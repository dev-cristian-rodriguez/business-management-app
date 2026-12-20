# API reference

The backend is a set of JSON route handlers under `src/app/api/` (Next.js App Router). They are built for the app's own pages; there is no public, versioned API.

## Conventions

- **Base path**: `/api`. Multi-word segments are kebab-case (`/api/cash-closings`).
- **Authentication**: a session cookie (`bm_session`, httpOnly, SameSite=Lax), set by `POST /api/auth/login` or `POST /api/auth/register`. Without it, `src/proxy.ts` answers `401` for every endpoint except the public ones.
- **Tenancy**: every business endpoint works on the user's **active business** (see `POST /api/businesses/switch`). An ID that belongs to another business answers `404`.
- **Requests**: write endpoints take `Content-Type: application/json` (anything else is `415`, which also blocks cross-site form posts). Bodies are limited to 1 MB (`413`). Input is validated with Zod (`src/lib/validators.ts`).
- **PATCH** changes only the fields that are sent.
- **Errors**: `{ "error": "<translated message>", "code"?: "<MACHINE_CODE>" }`, translated to the user's language. Common statuses: `400` invalid input, `401` not signed in, `403` not allowed (or `PASSWORD_CHANGE_REQUIRED`), `404` not found, `409` conflict (for example the stock changed meanwhile), `413` body too large, `429` rate-limited, `503` `FEATURE_UNAVAILABLE`.
- **Idempotency**: `POST /api/sales` and `POST /api/expenses` accept a client-generated `clientRef`; repeating a request with the same value returns the first result instead of recording it twice.

## Access levels

| Level | Who |
| --- | --- |
| Public | No session needed. |
| Signed in | Any logged-in user, even without a business. |
| Member | Any role in the active business: Owner, Admin or Employee. |
| Admin+ | Owner or Admin. |
| Owner | Owner only. |

"Rate-limited" means attempts are capped per client IP and/or per account, with the counters stored in Postgres.

## Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public, rate-limited | Create an account and its first business (terms must be accepted). Sends the verification email and signs in. |
| POST | `/api/auth/login` | Public, rate-limited | Sign in; sets the session cookie. |
| POST | `/api/auth/logout` | Public | Sign out; removes the session. |
| POST | `/api/auth/forgot` | Public, rate-limited | Request a password-reset email. Always answers the same, whether or not the account exists. |
| POST | `/api/auth/reset` | Public, rate-limited | Set a new password with the emailed token, then sign in. |

## Account

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| PATCH | `/api/account` | Signed in | Change name or password. Password changes are rate-limited and sign out the other devices. |
| DELETE | `/api/account` | Signed in, rate-limited | Delete the account (needs the password). Refused while you own a business that has other members. |
| POST | `/api/account/verify-email` | Signed in, rate-limited | Resend the verification email. |
| GET | `/api/account/export` | Owner, rate-limited | Download all the active business's data as JSON. |
| POST | `/api/locale` | Public | Set the language: saved on the account when signed in, and in the `bm_locale` cookie. |

## Businesses and team

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/businesses` | Signed in | Create another business (you become its owner). |
| POST | `/api/businesses/switch` | Signed in | Change the active business. |
| PATCH | `/api/businesses/current` | Admin+ | Edit the business profile (name, category, NIT, phone, address). |
| POST | `/api/members` | Owner | Add a team member with a temporary password (they must change it on first login). |
| PATCH | `/api/members/[id]` | Owner | Change a member's role. The owner can't be edited. |
| DELETE | `/api/members/[id]` | Owner | Remove a member. The owner can't be removed. |

## Sales, expenses and transactions

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/sales` | Member | Record a sale: products or a free amount, split payments, paid or on credit (credit limits are enforced). Idempotent via `clientRef`. |
| POST | `/api/expenses` | Member | Record an expense; purchase categories can restock products. Idempotent via `clientRef`. |
| PATCH | `/api/transactions/[id]` | Admin+ | Edit a transaction (concept, date, notes, amount, payment method, client or supplier, category). |
| DELETE | `/api/transactions/[id]` | Admin+ | Delete a transaction, reversing stock and debts. A snapshot is kept in the activity log. |
| GET | `/api/transactions/[id]/pdf` | Member | PDF receipt. Behind `NEXT_PUBLIC_FEATURE_PDF`: `503` while it's off. |

## Debts

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/debts/payments` | Member | Record a payment (abono) against a contact's open debts (FIFO) or one specific debt. |
| PATCH | `/api/debts/[id]` | Member | Set or clear a debt's due date. |

## Products and inventory

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/products` | Member | Paged product search. Query: `q`, `limit` (1–100), `cursor` (from `nextCursor`), `favorites=1`, `lowStock=1`, `tracked=1`, or `sku=` for an exact barcode lookup. Returns `{ items, nextCursor }`. |
| POST | `/api/products` | Admin+ | Create a product. |
| PATCH | `/api/products/[id]` | Admin+ | Edit a product. |
| DELETE | `/api/products/[id]` | Admin+ | Delete a product. |
| POST | `/api/products/[id]/stock` | Member | Set the stock to an exact quantity. Send the quantity you saw as `expected`; if the stock changed meanwhile the answer is `409`. |
| POST | `/api/categories` | Admin+ | Create an expense category. |
| PATCH | `/api/categories/[id]` | Admin+ | Edit or archive an expense category. |

## Clients and suppliers

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/clients` | Member | Search clients by name or phone (`q`). |
| POST | `/api/clients` | Member (setting a credit limit: Admin+) | Create a client. |
| PATCH | `/api/clients/[id]` | Member (changing the credit limit: Admin+) | Edit a client. |
| DELETE | `/api/clients/[id]` | Admin+ | Delete a client. |
| GET | `/api/clients/[id]/credit` | Member | Credit limit, amount owed and amount still available. |
| GET | `/api/suppliers` | Member | Search suppliers by name or phone (`q`). |
| POST | `/api/suppliers` | Member | Create a supplier. |
| PATCH | `/api/suppliers/[id]` | Member | Edit a supplier. |
| DELETE | `/api/suppliers/[id]` | Admin+ | Delete a supplier. |

## Quotes

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/quotes` | Member | Create a quote. |
| DELETE | `/api/quotes/[id]` | Member | Delete a quote. |
| GET | `/api/quotes/[id]/pdf` | Member | PDF quote. Behind `NEXT_PUBLIC_FEATURE_PDF`. |

## Recurring expenses and cash closing

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/recurring` | Admin+ | Create a recurring expense. |
| PATCH | `/api/recurring/[id]` | Admin+ | Edit or pause it. |
| DELETE | `/api/recurring/[id]` | Admin+ | Delete it. |
| POST | `/api/recurring/[id]/book` | Member (skipping: Admin+) | Record the due occurrence (`{ date }`), or skip it (`{ skip: true, date }`). The date pins the occurrence, so repeated taps don't book the next period. |
| POST | `/api/cash-closings` | Member | Save a cash-register closing for a day (counted cash, expected cash, difference). |

## Files

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/files` | Member | Upload a product image (multipart). Behind `NEXT_PUBLIC_FEATURE_FILE_UPLOADS`: `503` while it's off. |
| GET | `/api/files/[id]` | Member | Serve a stored file of the active business (with an ETag). |

## Search

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/search` | Member | Quick search for the command palette (Ctrl/Cmd+K): `q` (2–80 characters) matches customers, suppliers, products and transactions (`#number` too) of the active business, a few of each. A shorter `q` returns empty lists. |

## CSV exports

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/export/balance` | Member | Transactions between `from` and `to` (`YYYY-MM-DD`). |
| GET | `/api/export/debts` | Member | Open debts; `kind=receivable` (default) or `kind=payable`. |
| GET | `/api/export/inventory` | Member | Products and stock. |
| GET | `/api/export/reports` | Member (cost and profit columns: Admin+) | Profit per product between `from` and `to`; `sort=profit|revenue|units`. |

## System

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | `200 {"status":"ok","db":"ok",…}` when the database answers within 2 s, otherwise `503`. For load balancers and uptime monitors. |
