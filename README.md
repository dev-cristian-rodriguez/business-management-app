# Business Management

A multi-business ledger in the style of Treinta for any small business (shops, butcher shops, poultry farms, restaurants, services). It tracks **sales, expenses, debts (fiados), inventory, clients, suppliers and quotes**, and supports **user accounts, teams and roles**. The UI is in Spanish and mobile-first, with a responsive desktop layout and COP formatting (`$201.000`). It runs 100% locally on Next.js + PostgreSQL. No paid SaaS is involved.

## Quick start

```bash
cp .env.example .env
npm install            # also runs `prisma generate`
npm run db:up          # Postgres 16 in Docker (waits until healthy)
npm run db:migrate     # apply the database migrations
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
| `npm run db:migrate` | Apply pending migrations (`prisma migrate deploy`). Safe for production. |
| `npm run db:migrate:dev` | After editing `prisma/schema.prisma`: create a new migration and apply it. |
| `npm run db:reset` | **Drops all data**, re-applies the migrations and re-seeds. |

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
- **Transactions**: detail, printable receipt, edit, and delete. Deleting reverses stock and debts. Editing covers concept, date, notes, amount, payment method, client or supplier, and category, and keeps debts consistent with any abonos already made. A product sale's amount is derived from its items, so to change it you delete and re-create the sale.
- **Configuración**: business profile, team (add members, change roles), expense categories, recurring expenses, account and password, and multiple businesses per user.
- **Gastos recurrentes**: rent, payroll, utilities. They are never booked on their own: when one comes due it shows on Inicio, and you confirm it with one tap (or skip it). Any expense can also be marked "Repetir".
- **Cierre de caja**: cash received and paid for the day by payment method, the cash expected in the drawer, and the counted amount with the difference (sobrante/faltante). Keeps a history of closings.
- **Installable (PWA)**: add the app to your home screen or desktop. Shows an offline page when there's no connection, and financial data is never served from cache.
- **Coming soon (needs S3)**: product photos, business logo and PDF downloads are built behind feature flags and appear as "Próximamente". Printing (Imprimir → Save as PDF) works today.

## Architecture

- **Next.js 16 App Router** + React 19 + TypeScript + Tailwind CSS 4, with the Geist font (bundled locally).
- **PostgreSQL 16** (docker-compose) + **Prisma 6**. The schema is in `prisma/schema.prisma`.
- `src/server/ledger.ts`: every write is a Prisma transaction. Stock and debt decrements are guarded, abonos run with Serializable isolation, and each business gets its own sequential transaction numbers. When Postgres aborts a transaction because of a concurrent write, it is retried automatically (`runTx`). Purchases that restock inventory split their total across the products and update each product's cost as a weighted average.
- `src/server/queries.ts`: read models for the pages. Totals and the Deudas and Inicio summaries are aggregated in SQL. Balance lists are paged. Client and supplier pickers search the server (`GET /api/clients?q=`), and only the sale, quote and expense pages load the product catalog. Name and description search uses `pg_trgm` GIN indexes. `src/app/api/*` holds the JSON endpoints, validated with Zod (`src/lib/validators.ts`).
- **Languages**: English (default), Spanish and Portuguese, with [next-intl](https://next-intl.dev).
  - Each user's choice is saved on their account (Configuración → Cuenta → Language). Before login it is kept in the `bm_locale` cookie (picker on the login and sign-up pages), with the browser language as the fallback.
  - Texts live in `messages/<locale>/<namespace>.json`. A test checks that every language has the same keys and valid ICU syntax.
  - Numbers and dates follow the language: `$1,234,567` / `$1.234.567`, `Dec 07, 2026` / `07 dic 2026`. Money is always COP.
  - API errors are message keys, translated per request.
  - To add a language, add it to `src/i18n/config.ts`, copy `messages/en`, and add a row to the formatting table in `src/lib/format.ts`.
  - URLs stay in Spanish (`/ventas/nueva`).
- **Database migrations** live in `prisma/migrations` (the baseline is `0_init`). Change the schema, then run `npm run db:migrate:dev`, and commit the generated SQL.
- **File storage** (`src/server/storage`): the app only talks to an `ObjectStorage` interface with S3 semantics (`put`, `get`, `head`, `delete`, `signedUrl`). `STORAGE_DRIVER=mock-s3` (the default) simulates the bucket on disk under `.data/mock-s3/`, with ETags, NoSuchKey and logged calls. `s3.ts` is the real driver, ready to implement once the bucket exists. Postgres keeps only the metadata (`StoredFile`: key, type, size). Keys are scoped per tenant: `businesses/{id}/products/{uuid}.webp`. File types are checked from their content, not the declared type. Photos uploaded but never attached to a product are cleaned up after 24 hours.
- **Feature flags** (`src/lib/features.ts`): `NEXT_PUBLIC_FEATURE_FILE_UPLOADS` and `NEXT_PUBLIC_FEATURE_PDF`. While they're off, the UI shows "Próximamente" and the API answers `503 FEATURE_UNAVAILABLE`.
- Money is stored as integer COP. Quantities are `Decimal(14,3)`. Dates use the America/Bogota time zone.

### Users, tenancy and security

- `User` → `Membership` (role `OWNER` / `ADMIN` / `EMPLOYEE`) → `Business`. **Every record** (clients, suppliers, products, transactions, debts, quotes, categories, images) belongs to a business, and every query is scoped to the user's active business.
- Accounts created by a team owner must choose a new password on first login (`/cambiar-contrasena`). Until they do, the API answers `403 PASSWORD_CHANGE_REQUIRED`.
- Passwords are hashed with scrypt (`node:crypto`). Sessions use a random token in an httpOnly, SameSite=Lax cookie, and only its SHA-256 is stored. Changing your password signs out your other devices, and expired sessions are cleaned up. Mutation endpoints accept JSON only (CSRF defense).
- Login is rate-limited per client and per account. `X-Forwarded-For` is trusted only when `TRUST_PROXY=1`. The limiter lives in memory, so if you run several instances you'll need a shared store such as Redis.
- Permissions:
  - Employees can record sales, expenses and abonos.
  - Admins can also manage the catalog, the business and deletions.
  - Only owners manage the team.
