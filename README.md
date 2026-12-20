# Business Management

A multi-business ledger in the style of Treinta for any small business (shops, butcher shops, poultry farms, restaurants, services). It tracks **sales, expenses, debts (fiados), inventory, clients, suppliers and quotes**, and supports **user accounts, teams and roles**. The UI is in Spanish and mobile-first, with a responsive desktop layout and COP formatting (`$201.000`). It runs 100% locally on Next.js + PostgreSQL. No paid SaaS is involved.

## Quick start

```bash
cp .env.example .env
npm install            # also runs `prisma generate`
npm run db:up          # Postgres 16 in Docker (waits until healthy)
npm run db:push        # create the schema
npm run db:seed        # optional demo data (idempotent)
npm run dev            # http://localhost:3000
```

Demo accounts (password `demo1234`):

| Email | Role |
| --- | --- |
| `demo@negocio.co` | Owner of **Gallinas** (eggs, sold by unit) and **Carnes El Corral** (meat, sold by kg) |
| `santiago@negocio.co` | Employee in **Gallinas** |

You can also create a new account at `/registro`. Signing up creates your first business.

Other scripts: `npm run build`, `npm run typecheck`, `npm run db:studio`, `npm run db:down`, and `npm run db:reset` (**drops all data**, then re-seeds).

## Features

- **Inicio**: today's balance, a 7-day chart, receivables and payables, low stock, shortcuts and recent movements.
- **Balance**: day, week, month, year or custom range. Income and expense lists, a summary (payment methods, categories, top products, gross profit) and CSV export.
- **Nueva venta**: product sale (cart with quantity steppers, decimal quantities for kg/lb), free sale, discount in % or $, **split payments** (cash, card, transfer, Nequi, Daviplata, other), cash or credit, client, date and notes. Stock is deducted transactionally.
- **Nuevo gasto**: editable categories. Purchase categories can **restock inventory**. Supports paid or credit, and suppliers.
- **Deudas**: receivables and payables per contact, **abonos** (FIFO or applied to one specific debt), WhatsApp/SMS reminders and CSV export.
- **Inventario**: products with photos, units (unit, kg, g, lb, L, mL, m, box, pack, service), cost and price, low-stock alerts, stock adjustments with an audit history, and CSV export.
- **Clientes / Proveedores**: contacts with debt and purchase history.
- **Cotizaciones**: quotes that you can print, share, or convert into a sale.
- **Transactions**: detail, printable receipt, edit, and delete. Deleting reverses stock and debts.
- **Configuración**: business profile, team (add members, change roles), expense categories, account and password, and multiple businesses per user.

## Architecture

- **Next.js 16 App Router** + React 19 + TypeScript + Tailwind CSS 4, with the Geist font (bundled locally).
- **PostgreSQL 16** (docker-compose) + **Prisma 6**. The schema is in `prisma/schema.prisma`.
- `src/server/ledger.ts`: every write is a Prisma transaction. Stock and debt decrements are guarded, abonos run with Serializable isolation, and each business gets its own sequential transaction numbers.
- `src/server/queries.ts`: read models for the pages. `src/app/api/*` holds the JSON endpoints, validated with Zod (`src/lib/validators.ts`).
- Money is stored as integer COP. Quantities are `Decimal(14,3)`. Dates use the America/Bogota time zone.

### Users, tenancy and security

- `User` → `Membership` (role `OWNER` / `ADMIN` / `EMPLOYEE`) → `Business`. **Every record** (clients, suppliers, products, transactions, debts, quotes, categories, images) belongs to a business, and every query is scoped to the user's active business.
- Passwords are hashed with scrypt (`node:crypto`). Sessions use a random token in an httpOnly, SameSite=Lax cookie, and only its SHA-256 is stored. Login is rate-limited. JSON-only mutation endpoints (CSRF defense).
- Permissions:
  - Employees can record sales, expenses and abonos.
  - Admins can also manage the catalog, the business and deletions.
  - Only owners manage the team.
