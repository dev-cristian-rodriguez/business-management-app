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

You can also create a new account at `/register`. Signing up creates your first business.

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

CI (`.github/workflows/ci.yml`) runs schema validation, type check, lint, tests with coverage (with a Postgres service), build and a seed smoke test on every push and pull request. Separate jobs run the Playwright end-to-end suite and build the Docker image.

## Testing

- `npm test` runs the unit tests and the ledger integration tests against Postgres. `npm run test:coverage` runs the same tests and adds a v8 coverage report: a summary in the terminal, and HTML in `coverage/index.html`.
- `tests/unit/noHardcodedText.test.ts` fails if any `.tsx` file contains user-facing text that isn't in `messages/`. It prints `file:line` for each hit.
- End-to-end tests (Playwright, Chromium, with a mobile and a desktop viewport) live in `e2e/`. They drive the real app with the demo data:

  ```bash
  npm run db:migrate && npm run db:seed        # demo accounts must exist
  npm run build
  npx playwright install --with-deps chromium  # once
  E2E_START_SERVER=1 npm run test:e2e          # starts `next start -p 3100` and runs every spec
  # or, against an app that is already running:
  E2E_BASE_URL=http://localhost:3000 npm run test:e2e
  ```

  The report and traces go to `test-results/`. Open the report with `npx playwright show-report test-results/report`.

## Deployment

Docker image (Next.js standalone, non-root), `docker-compose.prod.yml` (app + Postgres + migrations), backups and restores, environment variables, health checks and an upgrade checklist: see [docs/DEPLOY.md](docs/DEPLOY.md).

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
- **Reportes**: profit and margin per product, best sellers, sales by weekday and hour, this period against the previous one, and top customers. CSV export. Employees don't see cost or profit.
- **Actividad** (owners and admins): an activity log of who recorded, edited or deleted what, and when. A deleted transaction keeps a full snapshot, so nothing disappears without a trace.
- **Selling faster**: favorite products pinned at the top, phone-camera barcode scanning (in browsers that support BarcodeDetector), and product search on the server for large catalogs.
- **Credit**: an optional credit limit per client, enforced on credit sales. Debts can have a due date, and overdue or old debts are listed with one-tap WhatsApp reminders.
- **IVA**: a tax rate per product (0/5/19%, included in the price). The receipt shows the base and IVA per rate, plus the business NIT. This is not a DIAN electronic invoice.
- **Unreliable connections**: if the connection drops while you save, the sale or expense is kept on the device and synced when you're back online. A client-generated key means a retry never records it twice. Pages themselves still need a connection.
- **Accounts**: forgot and reset password and email verification, sent by a pluggable mailer (in development it writes to `.data/mail-outbox/`). Terms are accepted at sign-up, with privacy and terms pages for Colombia's Ley 1581. You can export all your data as JSON or delete your account.
- **Coming soon (needs S3)**: product photos and the business logo are built behind feature flags and show as "Próximamente". PDF receipts and quotes are generated in-app with pdf-lib but stay behind their flag as well. Printing (Imprimir → Save as PDF) works today.

## Architecture

- **Next.js 16 App Router** + React 19 + TypeScript + Tailwind CSS 4, with the Geist font (bundled locally).
- **PostgreSQL 16** (docker-compose) + **Prisma 6**. The schema is in `prisma/schema.prisma`.
- `src/server/ledger.ts`: every write is a Prisma transaction. Stock and debt decrements are guarded, abonos run with Serializable isolation, and each business gets its own sequential transaction numbers. When Postgres aborts a transaction because of a concurrent write, it is retried automatically (`runTx`). Purchases that restock inventory split their total across the products and update each product's cost as a weighted average.
- `src/server/queries/`: read models for the pages, one file per domain (products, contacts, balance, debts, home, quotes, search, settings, reports), all imported from `@/server/queries`. Totals, reports and the Debts and Home summaries are aggregated in SQL. Balance, debt detail, quotes and contact lists are paged, and product search uses keyset paging. Client and supplier pickers search the server (`GET /api/clients?q=`), and only the sale, quote and expense pages load the product catalog. Name and description search uses `pg_trgm` GIN indexes. `src/app/api/*` holds the JSON endpoints, validated with Zod (`src/lib/validators.ts`).
- **Languages**: English (default), Spanish and Portuguese, with [next-intl](https://next-intl.dev).
  - Each user's choice is saved on their account (Configuración → Cuenta → Language). Before login it is kept in the `bm_locale` cookie (picker on the login and sign-up pages), with the browser language as the fallback.
  - Texts live in `messages/<locale>/<namespace>.json`. A test checks that every language has the same keys and valid ICU syntax.
  - Numbers and dates follow the language: `$1,234,567` / `$1.234.567`, `Dec 07, 2026` / `07 dic 2026`. Money is always COP.
  - API errors are message keys, translated per request.
  - To add a language, add it to `src/i18n/config.ts`, copy `messages/en`, and add a row to the formatting table in `src/lib/format.ts`.
  - URLs stay in Spanish (`/sales/new`).
- **Ledger** (`src/server/ledger/`): one module per area (sales, expenses, debts, transactions, inventory, quotes, recurring, cash). Every write runs in a database transaction and appends an `AuditLog` entry in that same transaction.
- **Security**: CSP, HSTS (production), frame and permissions headers (`next.config.ts`). Login, sign-up and reset are rate-limited in Postgres, so the limits are shared by every instance. Partial updates only touch the fields that were sent (`sentOnly`).
- **Observability**: one structured JSON log line per server error (`src/instrumentation.ts`, `src/server/log.ts`). `GET /api/health` checks the database.
- **Email** (`src/server/mail`): `MAIL_DRIVER=mock` (the default) writes each email to `.data/mail-outbox/`. Implement `smtp.ts` and set `MAIL_DRIVER=smtp` for real delivery, and set `APP_URL` so links point to your domain.
- **Database migrations** live in `prisma/migrations` (the baseline is `0_init`). Change the schema, then run `npm run db:migrate:dev`, and commit the generated SQL.
- **File storage** (`src/server/storage`): the app only talks to an `ObjectStorage` interface with S3 semantics (`put`, `get`, `head`, `delete`, `signedUrl`). `STORAGE_DRIVER=mock-s3` (the default) simulates the bucket on disk under `.data/mock-s3/`, with ETags, NoSuchKey and logged calls. `s3.ts` is the real driver, ready to implement once the bucket exists. Postgres keeps only the metadata (`StoredFile`: key, type, size). Keys are scoped per tenant: `businesses/{id}/products/{uuid}.webp`. File types are checked from their content, not the declared type. Photos uploaded but never attached to a product are cleaned up after 24 hours.
- **Feature flags** (`src/lib/features.ts`): `NEXT_PUBLIC_FEATURE_FILE_UPLOADS` and `NEXT_PUBLIC_FEATURE_PDF`. While they're off, the UI shows "Próximamente" and the API answers `503 FEATURE_UNAVAILABLE`.
- Money is stored as integer COP. Quantities are `Decimal(14,3)`. Dates use the America/Bogota time zone.

### Users, tenancy and security

- `User` → `Membership` (role `OWNER` / `ADMIN` / `EMPLOYEE`) → `Business`. **Every record** (clients, suppliers, products, transactions, debts, quotes, categories, images) belongs to a business, and every query is scoped to the user's active business.
- Accounts created by a team owner must choose a new password on first login (`/change-password`). Until they do, the API answers `403 PASSWORD_CHANGE_REQUIRED`.
- Passwords are hashed with scrypt (`node:crypto`). Sessions use a random token in an httpOnly, SameSite=Lax cookie, and only its SHA-256 is stored. Sessions last 30 days after the last visit (sliding expiry). Changing your password signs out your other devices. Mutation endpoints accept JSON only (CSRF defense), with a 1 MB body limit.
- Housekeeping runs daily inside the server (`src/server/maintenance.ts`): expired sessions, used sign-in tokens, stale rate-limit rows, photos never attached to a product, and activity-log entries older than `AUDIT_RETENTION_DAYS`. Run it by hand with `npm run maintenance`.
- Login is rate-limited per client and per account. `X-Forwarded-For` is trusted only when `TRUST_PROXY=1`. The limiter lives in memory, so if you run several instances you'll need a shared store such as Redis.
- Permissions:
  - Employees can record sales, expenses and abonos.
  - Admins can also manage the catalog, the business and deletions.
  - Only owners manage the team.
