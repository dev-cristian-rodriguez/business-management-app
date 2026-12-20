/**
 * Demo seed — idempotent: if the demo account already exists, nothing is written.
 *
 * Runs the real business logic (src/server/ledger.ts) so transaction numbers, stock
 * movements, debts and abonos are exactly what the app would produce. Executed with
 * `tsx --conditions=react-server` so the `server-only` guard resolves to a no-op.
 *
 * Accounts (password for both: demo1234):
 *   demo@negocio.co      — Propietario of "Gallinas" and "Carnes El Corral"
 *   santiago@negocio.co  — Empleado in "Gallinas"
 */
import type { PaymentMethod } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { addDays, todayKey } from "../src/lib/dates";
import { hashPassword } from "../src/server/password";
import { closeCashRegister, createBusiness, createExpense, createProduct, createQuote, createRecurring, createSale, recordDebtPayment, type Actor } from "../src/server/ledger";

const DEMO_EMAIL = "demo@negocio.co";
const EMPLOYEE_EMAIL = "santiago@negocio.co";
const PASSWORD = "demo1234";
const today = todayKey();
const ago = (n: number) => addDays(today, -n);

// Deterministic PRNG so every fresh seed produces the same history.
let state = 42;
const rand = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
const time = () => `${String(7 + Math.floor(rand() * 12)).padStart(2, "0")}:${String(Math.floor(rand() * 60)).padStart(2, "0")}`;

async function main() {
  if (await prisma.user.findUnique({ where: { email: DEMO_EMAIL } })) {
    console.log(`La cuenta demo (${DEMO_EMAIL}) ya existe: no se modificó nada.`);
    return;
  }
  const passwordHash = await hashPassword(PASSWORD);
  const owner = await prisma.user.create({ data: { name: "Usuario Demo", email: DEMO_EMAIL, passwordHash } });
  const employee = await prisma.user.create({ data: { name: "Santiago", email: EMPLOYEE_EMAIL, passwordHash } });

  // ─────────────── Business 1: egg / poultry ───────────────
  const gallinas = await createBusiness(owner.id, { name: "Gallinas", category: "Avícola / huevos", phone: "310 555 1234", address: "Vereda El Rosal, Finca La Esperanza" }, undefined, "es");
  await prisma.membership.create({ data: { userId: employee.id, businessId: gallinas.id, role: "EMPLOYEE" } });
  await prisma.user.update({ where: { id: employee.id }, data: { activeBusinessId: gallinas.id } });
  const A: Actor = { businessId: gallinas.id, userId: owner.id };
  const E: Actor = { businessId: gallinas.id, userId: employee.id };
  const cats = Object.fromEntries((await prisma.expenseCategory.findMany({ where: { businessId: gallinas.id } })).map((c) => [c.name, c.id]));

  const mk = (name: string, salePrice: number, costPrice: number, stockQty: number, low = 5, extra: object = {}) =>
    createProduct(A, { businessId: A.businessId, name, salePrice, costPrice, stockQty, lowStockThreshold: low, ...extra });
  const purina = await mk("Bulto de purina", 80_000, 72_000, 14, 3, { description: "Concentrado para gallinas ponedoras, bulto 40 kg", category: "Insumos" });
  const c14 = await mk("Cubeta de 14.000", 14_000, 10_000, 60, 8, { description: "Huevos café en cartón en bandeja", category: "Huevos" });
  const c15 = await mk("Cubeta de 15.000", 15_000, 10_800, 50, 8, { description: "Huevo AA café, 30 unidades", category: "Huevos" });
  const c16 = await mk("Cubeta de 16.000", 16_000, 11_500, 45, 8, { description: "Huevo AAA café, 30 unidades", category: "Huevos" });
  const c17 = await mk("Cubeta de 17.000", 17_000, 12_200, 40, 8, { description: "Huevo extra, 30 unidades", category: "Huevos" });
  const gallina = await mk("Gallina ponedora", 35_000, 22_000, 16, 4, { category: "Aves" });
  const eggs = [c14, c15, c16, c17];

  const client = (name: string, phone: string | null, note: string | null = null) => prisma.client.create({ data: { businessId: A.businessId, name, phone, note } });
  const angie = await client("Angie", "311 222 3344", "Compra para su panadería");
  const luz = await client("Señora Luz", "300 456 7890", "Fía los fines de semana");
  const mario = await client("Don Mario", "315 888 1200");
  const fogon = await client("Restaurante El Fogón", "320 444 9876", "Paga quincenal");
  const esquina = await client("Tienda La Esquina", "301 777 6655", "Pedido lunes y jueves");
  const carlos = await client("Carlos Ruiz", null, "Vecino");
  const clients = [angie, luz, mario, fogon, esquina, carlos];
  const campo = await prisma.supplier.create({ data: { businessId: A.businessId, name: "Agropecuaria El Campo", phone: "604 444 1020", note: "Distribuidor de purina" } });
  const rueda = await prisma.supplier.create({ data: { businessId: A.businessId, name: "Transportes Rueda", phone: "316 777 8899" } });

  const methods: PaymentMethod[] = ["CASH", "CASH", "CASH", "NEQUI", "TRANSFER", "DAVIPLATA"];

  // ~5 weeks of history.
  for (let d = 34; d >= 1; d--) {
    const salesToday = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < salesToday; i++) {
      const p = pick(eggs);
      const qty = 1 + Math.floor(rand() * 4);
      const left = await prisma.product.findUniqueOrThrow({ where: { id: p.id }, select: { stockQty: true } });
      if (left.stockQty.toNumber() < qty + 12) continue; // keep room for the scripted sales below
      await createSale(rand() < 0.3 ? E : A, {
        mode: "products",
        date: ago(d),
        time: time(),
        status: "PAID",
        items: [{ productId: p.id, quantity: qty, unitPrice: p.salePrice }],
        discount: 0,
        payments: [{ method: pick(methods), amount: p.salePrice * qty }],
        clientId: rand() < 0.6 ? pick(clients).id : null,
        description: null,
        notes: null,
        quoteId: null,
        amount: null,
      });
    }
    if (d % 7 === 0) {
      await createExpense(A, { date: ago(d), time: "09:30", status: "PAID", categoryId: cats["Transporte y domicilios"], amount: 40_000 + Math.floor(rand() * 4) * 5_000, method: "CASH", supplierId: rueda.id, description: "Flete de reparto", notes: null, restock: [] });
    }
    if (d % 10 === 0) {
      await createExpense(A, { date: ago(d), time: "08:15", status: "PAID", categoryId: cats["Compra de productos e insumos"], amount: 144_000, method: "TRANSFER", supplierId: campo.id, description: null, notes: null, restock: [{ productId: purina.id, quantity: 2 }] });
    }
  }
  await createExpense(A, { date: ago(18), time: "10:00", status: "PAID", categoryId: cats["Servicios públicos"], amount: 86_500, method: "TRANSFER", supplierId: null, description: "Recibo de luz del galpón", notes: null, restock: [] });
  await createExpense(A, { date: ago(5), time: "16:20", status: "PAID", categoryId: cats["Mantenimiento y reparaciones"], amount: 45_000, method: "CASH", supplierId: null, description: "Arreglo de bebederos", notes: null, restock: [] });

  // Credit sales (fiados) + abonos.
  const credit = (actor: Actor, c: { id: string }, p: { id: string; salePrice: number }, qty: number, d: number) =>
    createSale(actor, { mode: "products", date: ago(d), time: time(), status: "CREDIT", items: [{ productId: p.id, quantity: qty, unitPrice: p.salePrice }], discount: 0, clientId: c.id, description: null, notes: null, quoteId: null, amount: null });
  await credit(E, luz, c14, 2, 12);
  await credit(A, angie, c16, 2, 9);
  await credit(A, angie, c15, 1, 3);
  await credit(A, fogon, c17, 6, 15);
  await credit(A, fogon, c14, 5, 6);
  await credit(A, esquina, c15, 4, 4);
  await credit(A, mario, gallina, 2, 20);
  await recordDebtPayment(A, { kind: "RECEIVABLE", partyId: fogon.id, debtId: null, amount: 60_000, method: "CASH", date: ago(8), note: "Abono quincena", settle: false });
  await recordDebtPayment(A, { kind: "RECEIVABLE", partyId: mario.id, debtId: null, amount: 70_000, method: "NEQUI", date: ago(10), note: null, settle: true });

  // Payable to the feed supplier, partially paid.
  await createExpense(A, { date: ago(7), time: "07:45", status: "CREDIT", categoryId: cats["Compra de productos e insumos"], amount: 720_000, method: "CASH", supplierId: campo.id, description: "10 Bulto de purina a crédito", notes: null, restock: [{ productId: purina.id, quantity: 10 }] });
  await recordDebtPayment(A, { kind: "PAYABLE", partyId: campo.id, debtId: null, amount: 300_000, method: "TRANSFER", date: ago(2), note: null, settle: false });

  // Today: a split-payment sale with discount, a free sale, an expense — then sell most purina so it shows as low stock.
  await createSale(A, {
    mode: "products",
    date: today,
    time: "08:40",
    status: "PAID",
    items: [
      { productId: c16.id, quantity: 5, unitPrice: 16_000 },
      { productId: c14.id, quantity: 4, unitPrice: 14_000 },
    ],
    discount: 6_000,
    payments: [
      { method: "CASH", amount: 80_000 },
      { method: "NEQUI", amount: 50_000 },
    ],
    clientId: esquina.id,
    description: null,
    notes: "Pedido del jueves",
    quoteId: null,
    amount: null,
  });
  await createSale(E, { mode: "free", date: today, time: "11:05", status: "PAID", amount: 12_000, discount: 0, items: [], payments: [{ method: "CASH", amount: 12_000 }], clientId: null, description: "Huevos sueltos", notes: null, quoteId: null });
  await createExpense(A, { date: today, time: "13:10", status: "PAID", categoryId: cats["Transporte y domicilios"], amount: 25_000, method: "CASH", supplierId: null, description: "Domicilio en moto", notes: null, restock: [] });
  const purinaNow = await prisma.product.findUniqueOrThrow({ where: { id: purina.id } });
  const sellPurina = Math.max(0, purinaNow.stockQty.toNumber() - 2);
  if (sellPurina > 0) {
    await createSale(A, { mode: "products", date: ago(1), time: "15:30", status: "PAID", items: [{ productId: purina.id, quantity: sellPurina, unitPrice: 80_000 }], discount: 0, payments: [{ method: "TRANSFER", amount: 80_000 * sellPurina }], clientId: carlos.id, description: null, notes: "Vecinos de la vereda", quoteId: null, amount: null });
  }
  await createQuote(A, { clientId: fogon.id, items: [{ productId: c17.id, quantity: 10, unitPrice: 16_500 }, { productId: c16.id, quantity: 10, unitPrice: 15_500 }], discount: 0, notes: "Entrega los martes antes de las 7 a.m.", validUntil: addDays(today, 7) });

  // Recurring expenses: one due today (shows on Inicio), one later this month. Plus yesterday's cash closing.
  await createRecurring(A, { description: "Arriendo del galpón", amount: 450_000, method: "TRANSFER", categoryId: cats["Arriendo"], supplierId: null, frequency: "MONTHLY", nextDate: today });
  await createRecurring(A, { description: "Pago a Santiago (quincena)", amount: 650_000, method: "NEQUI", categoryId: cats["Nómina"], supplierId: null, frequency: "BIWEEKLY", nextDate: addDays(today, 9) });
  await closeCashRegister(A, { date: ago(1), openingCash: 100_000, countedCash: 0, note: null }).then((c) =>
    prisma.cashClosing.update({ where: { id: c.id }, data: { countedCash: c.expectedCash, difference: 0, note: "Cuadró" } }),
  );

  // ─────────────── Business 2: butcher shop (sold by kg) ───────────────
  const corral = await createBusiness(owner.id, { name: "Carnes El Corral", category: "Carnicería", phone: "604 321 0099", address: "Cra 45 #12-30, Local 3" }, undefined, "es");
  const B: Actor = { businessId: corral.id, userId: owner.id };
  const bcats = Object.fromEntries((await prisma.expenseCategory.findMany({ where: { businessId: corral.id } })).map((c) => [c.name, c.id]));
  const meat = (name: string, salePrice: number, costPrice: number, stockQty: number, unit: "KG" | "LB" | "PACK" | "SERVICE", low = 3) =>
    createProduct(B, { businessId: B.businessId, name, salePrice, costPrice, stockQty: unit === "SERVICE" ? 0 : stockQty, lowStockThreshold: low, unit, trackStock: unit !== "SERVICE", category: unit === "SERVICE" ? "Servicios" : "Carnes" });
  const molida = await meat("Carne molida de res", 24_000, 17_500, 22.5, "KG", 5);
  const costilla = await meat("Costilla de res", 19_000, 13_000, 15.75, "KG", 4);
  const pechuga = await meat("Pechuga de pollo", 16_500, 11_800, 3.2, "KG", 4);
  const chorizo = await meat("Chorizo santarrosano x5", 14_000, 9_000, 30, "PACK", 6);
  const domicilio = await meat("Domicilio", 4_000, 0, 0, "SERVICE");
  const dona = await prisma.client.create({ data: { businessId: B.businessId, name: "Doña Gloria", phone: "312 111 2233", note: "Asado los domingos" } });
  const frigo = await prisma.supplier.create({ data: { businessId: B.businessId, name: "Frigorífico Central", phone: "604 999 1100" } });

  await createSale(B, { mode: "products", date: ago(2), time: "10:15", status: "PAID", items: [{ productId: molida.id, quantity: 2.5, unitPrice: 24_000 }, { productId: domicilio.id, quantity: 1, unitPrice: 4_000 }], discount: 0, payments: [{ method: "CASH", amount: 64_000 }], clientId: null, description: null, notes: null, quoteId: null, amount: null });
  await createSale(B, { mode: "products", date: ago(1), time: "17:40", status: "CREDIT", items: [{ productId: costilla.id, quantity: 3.25, unitPrice: 19_000 }, { productId: chorizo.id, quantity: 2, unitPrice: 14_000 }], discount: 0, clientId: dona.id, description: null, notes: null, quoteId: null, amount: null });
  await createSale(B, { mode: "products", date: today, time: "09:05", status: "PAID", items: [{ productId: pechuga.id, quantity: 1.5, unitPrice: 16_500 }], discount: 0, payments: [{ method: "DAVIPLATA", amount: 24_750 }], clientId: null, description: null, notes: null, quoteId: null, amount: null });
  await createExpense(B, { date: ago(3), time: "06:30", status: "CREDIT", categoryId: bcats["Compra de productos e insumos"], amount: 410_000, method: "CASH", supplierId: frigo.id, description: "Media canal de res", notes: null, restock: [{ productId: molida.id, quantity: 10 }, { productId: costilla.id, quantity: 8 }] });
  await createExpense(B, { date: ago(10), time: "08:00", status: "PAID", categoryId: bcats["Arriendo"], amount: 1_200_000, method: "TRANSFER", supplierId: null, description: "Arriendo del local", notes: null, restock: [] });

  // The owner lands on "Gallinas" by default.
  await prisma.user.update({ where: { id: owner.id }, data: { activeBusinessId: gallinas.id } });

  const [tx, prods] = await Promise.all([prisma.transaction.count(), prisma.product.count()]);
  console.log(`Listo: 2 negocios, ${prods} productos, ${tx} transacciones.`);
  console.log(`Ingresa con ${DEMO_EMAIL} / ${PASSWORD}  (empleado: ${EMPLOYEE_EMAIL} / ${PASSWORD})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
