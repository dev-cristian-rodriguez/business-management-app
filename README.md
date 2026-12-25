# Business Management

A multi-business ledger in the style of Treinta for any small business (shops, butcher shops, poultry farms, restaurants, services). It tracks **sales, expenses, debts (fiados), inventory, clients, suppliers and quotes**, and supports **user accounts, teams and roles**. The UI is mobile-first with a responsive desktop layout, available in **Spanish (default), English and Portuguese**, with money in COP (`$201,000` / `$201.000`). It runs 100% locally on Next.js + PostgreSQL. No paid SaaS is involved.

## Quick start

```bash
cp .env.example .env
npm install            # also runs `prisma generate`
npm run db:up          # Postgres 16 in Docker on localhost:5433 (user/password root/root), waits until healthy
npm run db:migrate     # apply the database migrations
npm run db:seed        # optional demo data (idempotent)
npm run dev            # http://localhost:3000
```

The local database settings come from `.env` (`DB_USER`, `DB_PASSWORD`, `DB_DATABASE`, `DB_HOST`, `DB_PORT`, `DATABASE_URL`). Port 5433 is used so the app doesn't clash with a Postgres already running on 5432.

Demo accounts (password `demo1234`):

| Email | Role |
| --- | --- |
| `demo@negocio.co` | Owner of **Gallinas** (eggs, sold by unit) and **Carnes El Corral** (meat, sold by kg) |
| `santiago@negocio.co` | Employee in **Gallinas** |

You can also create a new account at `/register`. Signing up creates your first business.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` / `npm run build` / `npm start` | Development server / production build / production server. |
| `npm test` | Unit tests plus integration tests against Postgres. They use a separate `business_management_test` database, created and migrated automatically. |
| `npm run test:unit` | Unit tests only (no database needed). |
| `npm run test:coverage` | Same as `npm test`, plus a v8 coverage report (`coverage/index.html`). |
| `npm run test:e2e` | Playwright end-to-end tests (see Testing). |
| `npm run lint` / `npm run typecheck` | ESLint (zero warnings allowed) / TypeScript. |
| `npm run check` | Type check, lint and tests, all in one command. |
| `npm run db:up` / `npm run db:down` | Start / stop the local Postgres container. |
| `npm run db:studio` | Prisma Studio. |
| `npm run db:migrate` | Apply pending migrations (`prisma migrate deploy`). Safe for production. |
| `npm run db:migrate:dev` | After editing `prisma/schema.prisma`: create a new migration and apply it. |
| `npm run db:seed` | Load the demo data (idempotent). |
| `npm run db:reset` | **Drops all data**, re-applies the migrations and re-seeds. |
| `npm run maintenance` | One housekeeping run (the server also runs it daily; see Security). |

CI (`.github/workflows/ci.yml`) runs on every push and pull request: schema validation, type check, lint, tests with coverage (with a Postgres service), build and a seed smoke test. Separate jobs run the Playwright end-to-end suite and build the Docker image.

## Testing

- `npm test` runs the unit tests (`tests/unit`) and the integration tests (`tests/integration`) against Postgres. Integration tests cover the ledger, accounts, permissions-sensitive queries, paging, reports, storage, PDFs and housekeeping.
- `tests/unit/noHardcodedText.test.ts` fails if any `.tsx` file contains user-facing text that isn't in `messages/`. It prints `file:line` for each hit. `tests/unit/i18n.test.ts` checks that every language has the same keys and valid ICU syntax.
- End-to-end tests (Playwright, Chromium, with a mobile and a desktop viewport) live in `e2e/`. They drive the real app with the demo data:

  ```bash
  npm run build
  npx playwright install --with-deps chromium  # once
  E2E_START_SERVER=1 npm run test:e2e          # migrates + seeds its own database, starts `next start -p 3100`, runs every spec
  # or, against an app that is already running (it must have the demo data):
  E2E_BASE_URL=http://localhost:3000 npm run test:e2e
  ```

  With `E2E_START_SERVER=1` the tests never touch your development data: they run on a separate database, `E2E_DATABASE_URL`, or by default the `DATABASE_URL` server with the database name + `_e2e` (created, migrated and seeded with the demo accounts on every run).

  The report and traces go to `test-results/`. Open the report with `npx playwright show-report test-results/report`.

## Documentation

- [docs/API.md](docs/API.md): every backend endpoint, with its method, permissions and purpose.
- [docs/DEPLOY.md](docs/DEPLOY.md): Docker image, `docker-compose.prod.yml` (app + Postgres + migrations), environment variables, backups and restores, health checks, logs, housekeeping and an upgrade checklist.

## Features

| Area | Page | What it does |
| --- | --- | --- |
| **Home** | `/` | Today's balance, a 7-day chart, receivables and payables, low stock, recurring expenses that are due, shortcuts and recent movements. |
| **Balance** | `/balance` | Day, week, month, year or custom range. Income and expense lists, a summary (payment methods, expense categories, top products, gross profit) and CSV export. |
| **New sale** | `/sales/new` | Product sale (cart with quantity steppers, decimal quantities for kg/lb) or free sale, discount in % or $, **split payments** (cash, card, transfer, Nequi, Daviplata, other), paid or on credit, client, date and notes. Stock is deducted in the same database transaction. |
| **New expense** | `/expenses/new` | Editable categories. Purchase categories can **restock inventory**. Paid or on credit, with suppliers. Any expense can be marked "Repeat". |
| **Debts** | `/debts` | Receivables and payables per contact, **payments (abonos)** applied FIFO or to one specific debt, due dates, an overdue total, WhatsApp/SMS reminders, and CSV export. The detail page is paged. |
| **Inventory** | `/inventory` | Products with units (unit, kg, g, lb, L, mL, m, box, pack, service), cost and price, IVA rate, low-stock alerts, stock adjustments with a history, favorites and CSV export. |
| **Customers / Suppliers** | `/clients`, `/suppliers` | Contacts with their debts, purchase history and, for customers, an optional credit limit. |
| **Quotes** | `/quotes` | Quotes that you can print, share, or convert into a sale. |
| **Transactions** | `/transactions/[id]` | Detail, printable receipt, edit and delete. Deleting reverses stock and debts. Editing covers concept, date, notes, amount, payment method, client or supplier, and category, and keeps debts consistent with payments already made. A product sale's amount comes from its items, so to change it you delete and re-create the sale. |
| **Cash closing** | `/cash` | Cash received and paid for the day by payment method, the cash expected in the drawer, the counted amount and the difference (over/short). Keeps a history of closings. |
| **Reports** | `/reports` | Profit and margin per product, best sellers, sales by weekday and hour, this period against the previous one, and top customers. CSV export. Employees don't see cost or profit. |
| **Activity** | `/activity` | Owners and admins: who recorded, edited or deleted what, and when. A deleted transaction keeps a full snapshot. |
| **Search** | `/search`, Ctrl/Cmd+K | Customers, suppliers, products and transactions (by text or `#number`). On desktop, the command palette (Ctrl/Cmd+K, or the search box in the top bar) also jumps to any page or starts any action. |
| **Settings** | `/settings` | Business profile, team (add members, change roles), expense categories, recurring expenses, account, password and language, data export, account deletion, and multiple businesses per user. |

Also:

- **Desktop and mobile layouts**: on phones, one column with a bottom nav. On desktop, a collapsible sidebar, a top bar (breadcrumbs, search, "+ New" menu), dashboards with charts, sortable tables, side panels for details, and a point-of-sale screen (product grid with a fixed cart; `/` focuses search, Enter adds, barcode scanners work as keyboards).
- **Light and dark themes**: System, Light or Dark from the account menu or Settings → Account, remembered per device (`bm_theme` cookie, so there's no flash on load).
- **Recurring expenses**: rent, payroll, utilities. They are never booked on their own: when one comes due it shows on Home, and you confirm it with one tap (or skip it).
- **Selling faster**: favorite products pinned at the top, phone-camera barcode scanning (in browsers that support BarcodeDetector), and server-side product search for large catalogs.
- **IVA**: a tax rate per product (0/5/19%, included in the price). The receipt shows the base and IVA per rate, plus the business NIT. This is not a DIAN electronic invoice.
- **Unreliable connections**: if the connection drops while you save, the sale or expense is kept on the device and synced when you're back online. A client-generated key (`clientRef`) means a retry never records it twice. Pages themselves still need a connection.
- **Installable (PWA)**: add the app to your home screen or desktop. It shows an offline page when there's no connection, and financial data is never served from cache.
- **Accounts**: forgot and reset password (`/forgot-password`, `/reset-password`) and email verification (`/verify-email`), sent by a pluggable mailer (in development it writes to `.data/mail-outbox/`). Terms are accepted at sign-up, with privacy and terms pages for Colombia's Ley 1581. You can export all your data as JSON or delete your account.
- **Coming soon (needs S3)**: product photos and the business logo are built behind feature flags and show as "Coming soon". PDF receipts and quotes are generated in-app with pdf-lib but stay behind their flag as well. Printing (Print → Save as PDF) works today.

## Architecture

- **Next.js 16 App Router** + React 19 + TypeScript (strict) + Tailwind CSS 4, with the Geist font bundled locally. `src/proxy.ts` is the request gate (Next 16's middleware).
- **PostgreSQL 16** + **Prisma 6**. The schema is `prisma/schema.prisma`; migrations live in `prisma/migrations` (baseline `0_init`). Change the schema, run `npm run db:migrate:dev`, and commit the generated SQL.
- **Writes** (`src/server/ledger/`): one module per area (sales, expenses, debts, transactions, inventory, quotes, recurring, cash, businesses), imported from `@/server/ledger`.
  - Every write runs in a database transaction and appends an `AuditLog` entry in that same transaction.
  - Stock and debt decrements are guarded, payments run with Serializable isolation, and each business gets its own sequential transaction and quote numbers.
  - When Postgres aborts a transaction because of a concurrent write, `runTx` retries it automatically.
  - Purchases that restock inventory split their total across the products and update each product's cost as a weighted average.
- **Reads** (`src/server/queries/`): one module per domain (products, contacts, balance, debts, home, quotes, search, settings, reports), imported from `@/server/queries`.
  - Totals, reports and the Debts and Home summaries are aggregated in SQL, never by loading rows into Node.
  - Lists are bounded: Balance, debt detail, quotes, contacts and inventory grow with "See more" (`?limit=`), and product search uses keyset paging.
  - Name and description search uses `pg_trgm` GIN indexes.
- **API** (`src/app/api/`): JSON route handlers, validated with Zod (`src/lib/validators.ts`), wrapped by `route()` in `src/lib/http.ts`, which turns errors into translated `{ error, code? }` responses. See [docs/API.md](docs/API.md).
- **Languages**: Spanish (default), English and Portuguese, with [next-intl](https://next-intl.dev).
  - Each user's choice is saved on their account (Settings → Account → Language). Before login it is kept in the `bm_locale` cookie (picker on the login and sign-up pages), and Spanish is used until a language is chosen (the browser language is ignored).
  - Texts live in `messages/<locale>/<namespace>.json`.
  - Numbers and dates follow the language: `$1,234,567` / `$1.234.567`, `Dec 07, 2026` / `07 dic 2026`. Money is always COP.
  - API errors are message keys, translated per request.
  - To add a language, add it to `src/i18n/config.ts`, copy `messages/en`, and add a row to the formatting table in `src/lib/format.ts`.
- **Time zone**: `BUSINESS_TZ` in `src/lib/dates.ts` (America/Bogota) is the single source for UI formatting, date maths and SQL.
- **Money and quantities**: money is stored as integer COP; quantities are `Decimal(14,3)`.
- **Email** (`src/server/mail`): `MAIL_DRIVER=mock` (the default) writes each email to `.data/mail-outbox/`. Implement `smtp.ts` and set `MAIL_DRIVER=smtp` for real delivery, and set `APP_URL` so links point to your domain.
- **File storage** (`src/server/storage`): the app only talks to an `ObjectStorage` interface with S3 semantics (`put`, `get`, `head`, `delete`, `signedUrl`).
  - `STORAGE_DRIVER=mock-s3` (the default) simulates the bucket on disk under `.data/mock-s3/`, with ETags, NoSuchKey and logged calls. `s3.ts` is the real driver, ready to implement once the bucket exists.
  - Postgres keeps only the metadata (`StoredFile`: key, type, size). Keys are scoped per tenant: `businesses/{id}/products/{uuid}.webp`. File types are checked from their content, not the declared type.
- **Feature flags** (`src/lib/features.ts`): `NEXT_PUBLIC_FEATURE_FILE_UPLOADS` and `NEXT_PUBLIC_FEATURE_PDF`. While they're off, the UI shows "Coming soon" and the API answers `503 FEATURE_UNAVAILABLE`.
- **Observability**: one structured JSON log line per server error (`src/instrumentation.ts`, `src/server/log.ts`). `GET /api/health` checks the database.

### Project structure

```
src/
  app/            pages and API routes (App Router). (app) = signed-in area, (auth) = login/register
  components/     React components; ui/ holds the shared primitives, settings/ one file per settings section
  i18n/           locale resolution and next-intl setup
  lib/            code shared by client and server (validators, formatting, dates, http helpers)
  server/         server-only code: auth, ledger/ (writes), queries/ (reads), storage, mail, maintenance
  proxy.ts        request gate (auth redirect, session cookie renewal)
messages/         translations: <locale>/<namespace>.json
prisma/           schema, migrations, seed
tests/            unit/ and integration/ (Vitest)
e2e/              Playwright specs
scripts/          backupDb.sh, restoreDb.sh, maintenance.ts
docs/             API and deployment docs
```

### Conventions

- **Code and names in English.** No Spanish file, folder, route or identifier names; Spanish and Portuguese appear only in `messages/` and in demo data.
- **File and folder names in camelCase** (`saleFlow.tsx`, `useCart.ts`, `mockS3.ts`), except names a tool requires (`not-found.tsx`, `docker-compose.yml`, `package-lock.json`).
- **URLs in kebab-case**: route folders under `src/app` are URL segments, so multi-word ones use kebab-case (`/forgot-password`, `/api/cash-closings`).
- **No hardcoded UI text**: every user-facing string goes through `messages/` (enforced by a test).
- **Theme colors through tokens**: colors come from the CSS variables in `src/app/globals.css` (`bg-card`, `bg-surface`, `text-ink`, `text-muted`, `border-line`, `bg-inverse` for dark surfaces with white text, `text-income`/`text-expense`…), which switch in dark mode. Don't use `bg-white`, `bg-ink` or hex colors in components; use `bg-black/NN` for overlays.
- **Responsive split**: mobile and desktop share pages; desktop-only markup is `hidden md:block`, mobile-only is `md:hidden`. Desktop changes must leave the mobile layout as it is.
- **Partial updates** only touch the fields that were sent (`sentOnly` in `src/lib/http.ts`), because Zod applies `.default()` even inside `.partial()`.

### Users, tenancy and security

- `User` → `Membership` (role `OWNER` / `ADMIN` / `EMPLOYEE`) → `Business`. **Every record** (clients, suppliers, products, transactions, debts, quotes, categories, files) belongs to a business, and every query is scoped to the user's active business. Another business's ID returns 404.
- Permissions:
  - Employees can record sales, expenses and payments.
  - Admins can also manage the catalog, the business, edits and deletions.
  - Only owners manage the team and export the business data.
- Accounts created by a team owner must choose a new password on first login (`/change-password`). Until they do, the API answers `403 PASSWORD_CHANGE_REQUIRED`.
- Passwords are hashed with scrypt (`node:crypto`). Sessions use a random token in an httpOnly, SameSite=Lax cookie, and only its SHA-256 is stored. Sessions last 30 days after the last visit (sliding expiry). Changing your password signs out your other devices.
- Mutation endpoints accept JSON only (CSRF defense), with a 1 MB body limit (413 above it).
- Login, sign-up, password reset and other sensitive endpoints are rate-limited per client and per account. The limits are stored in Postgres, so every instance shares them. `X-Forwarded-For` is trusted only when `TRUST_PROXY=1`.
- Security headers (CSP, HSTS in production, frame and permissions policies) are set in `next.config.ts`.
- Housekeeping runs daily inside the server (`src/server/maintenance.ts`): expired sessions, used sign-in tokens, stale rate-limit rows, photos never attached to a product, and activity-log entries older than `AUDIT_RETENTION_DAYS` (default 730). Run it by hand with `npm run maintenance`.
