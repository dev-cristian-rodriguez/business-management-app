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

Other scripts:

| Script | What it does |
| --- | --- |
| `npm test` | Unit tests plus ledger integration tests against Postgres. They use a separate `business_management_test` database, created automatically. |
| `npm run test:unit` | Unit tests only (no database needed). |
| `npm run lint` / `npm run typecheck` | ESLint (zero warnings allowed) / TypeScript. |
| `npm run check` | Type check, lint and tests, all in one command. |
| `npm run build` | Production build. |
| `npm run db:studio` / `npm run db:down` | Prisma Studio / stop Postgres. |
| `npm run db:reset` | **Drops all data**, then re-seeds. |

CI (`.github/workflows/ci.yml`) runs schema validation, type check, lint, tests (with a Postgres service), build and a seed smoke test on every push and pull request.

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
- `src/server/ledger.ts`: every write is a Prisma transaction. Stock and debt decrements are guarded, abonos run with Serializable isolation, and each business gets its own sequential transaction numbers. When Postgres aborts a transaction because of a concurrent write, it is retried automatically (`runTx`). Purchases that restock inventory split their total across the products and update each product's cost as a weighted average.
- `src/server/queries.ts`: read models for the pages. Totals and the Deudas and Inicio summaries are aggregated in SQL. Balance lists are paged. Client and supplier pickers search the server (`GET /api/clients?q=`), and only the sale, quote and expense pages load the product catalog. Name and description search uses `pg_trgm` GIN indexes. `src/app/api/*` holds the JSON endpoints, validated with Zod (`src/lib/validators.ts`).
- Money is stored as integer COP. Quantities are `Decimal(14,3)`. Dates use the America/Bogota time zone.

### Users, tenancy and security

- `User` → `Membership` (role `OWNER` / `ADMIN` / `EMPLOYEE`) → `Business`. **Every record** (clients, suppliers, products, transactions, debts, quotes, categories, images) belongs to a business, and every query is scoped to the user's active business.
- Passwords are hashed with scrypt (`node:crypto`). Sessions use a random token in an httpOnly, SameSite=Lax cookie, and only its SHA-256 is stored. Changing your password signs out your other devices, and expired sessions are cleaned up. Mutation endpoints accept JSON only (CSRF defense).
- Login is rate-limited per client and per account. `X-Forwarded-For` is trusted only when `TRUST_PROXY=1`. The limiter lives in memory, so if you run several instances you'll need a shared store such as Redis.
- Permissions:
  - Employees can record sales, expenses and abonos.
  - Admins can also manage the catalog, the business and deletions.
  - Only owners manage the team.
