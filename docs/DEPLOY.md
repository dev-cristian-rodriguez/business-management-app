# Deploying Business Management

The app ships as one Docker image (Next.js standalone server) plus a one-off `migrate` image, and needs a PostgreSQL 16 database. `docker-compose.prod.yml` wires all three together on a single host. The same images work on any container platform (ECS, Fly.io, Railway, Kubernetes, and so on).

## 1. Build and run

```bash
cp .env.example .env.production        # then edit it: see the table below
# required in .env.production: DB_PASSWORD, APP_URL
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml ps        # app should become "healthy"
```

What happens:

1. `postgres` starts, with its data in the `pgdata` volume. It is not published on the host.
2. `migrate` (Dockerfile target `migrate`) runs `prisma migrate deploy` once, then exits.
3. `app` (Dockerfile target `runtime`) starts after the migration has succeeded. It listens on `APP_PORT` (default 3000), runs as the non-root user `nextjs`, and keeps mock S3 objects and the mock mail outbox in the `appdata` volume (`/app/.data`).

To load the demo data into a fresh database (optional, never in a real production database):

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate npm run db:seed
```

Building the images on their own:

```bash
docker build -t business-management .                                   # runtime (default target)
docker build -t business-management-migrate --target migrate .
docker build --build-arg NEXT_PUBLIC_FEATURE_PDF=true -t business-management .   # with a feature flag
```

**HTTPS is required.** In production the session cookie is `Secure`, so browsers only send it over HTTPS (plain `http://localhost` is the one exception). Put a TLS-terminating reverse proxy in front of port 3000, such as Caddy, nginx, Traefik or a cloud load balancer, and set `TRUST_PROXY=1` so rate limiting sees the real client IP.

Minimal Caddy example:

```
app.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

## 2. Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | (none) | Postgres connection string. In `docker-compose.prod.yml` it is built from `POSTGRES_*`. |
| `DB_PORT` | no (local dev) | `5433` | Host port of the development Postgres in `docker-compose.yml`. Not used by `docker-compose.prod.yml`, where Postgres isn't published. |
| `DB_USER` / `DB_PASSWORD` / `DB_DATABASE` | compose | `bm_admin` / (none) / `business_management` | Credentials of the bundled Postgres. The password is required. |
| `APP_URL` | yes | `http://localhost:3000` | Public base URL, used for links in emails (password reset, email verification). |
| `APP_PORT` | no | `3000` | Host port that compose publishes. |
| `AUDIT_RETENTION_DAYS` | no | `730` | Days of activity log to keep. `0` keeps everything. |
| `MAINTENANCE_INTERVAL_HOURS` | no | `24` | How often the server runs its housekeeping (expired sessions and tokens, stale rate limits, orphan photos, old activity log). `0` turns it off, for example if you run `npm run maintenance` from cron instead. |
| `TRUST_PROXY` | behind a proxy | off | `1` = trust `X-Forwarded-For` for rate limiting. Enable it **only** behind a proxy you control, or clients can spoof their IP. |
| `APP_VERSION` | no | package version | Reported by `/api/health`, and used as the image tag in compose. |
| `STORAGE_DRIVER` | no | `mock-s3` | `mock-s3` stores files on disk under `.data/mock-s3`. `s3` uses the real bucket (`src/server/storage/s3.ts`). |
| `S3_BUCKET` / `S3_REGION` / `S3_ENDPOINT` | with `s3` | `business-management-local` / `us-east-1` / (none) | Bucket settings. Set `S3_ENDPOINT` only for S3-compatible services (R2, MinIO). Credentials come from the standard AWS environment or role. |
| `MOCK_S3_DIR` | no | `.data/mock-s3` | Where the mock bucket lives. |
| `MOCK_S3_LATENCY_MS` | no | `25` | Simulated latency of the mock bucket. |
| `MAIL_DRIVER` | no | `mock` | `mock` writes each email to `MOCK_MAIL_DIR` (`.html` + `.json`) and logs a `[mock-mail] … link=…` line. `smtp` is for real delivery: implement `src/server/mail/smtp.ts` first (it is a documented stub). |
| `MAIL_FROM` | with `smtp` | (none) | Sender, e.g. `"Business Management <no-reply@example.com>"`. |
| `MOCK_MAIL_DIR` | no | `.data/mail-outbox` | Outbox folder of the mock mailer. |
| `SMTP_URL` | with `smtp` | (none) | Provider URL, if you use the SMTP option in `smtp.ts`. |
| `NEXT_PUBLIC_FEATURE_FILE_UPLOADS` | no | off | `true` turns on product photos and the business logo. **Build-time**: pass it as a build arg and rebuild. Needs working storage. |
| `NEXT_PUBLIC_FEATURE_PDF` | no | off | `true` turns on PDF downloads. **Build-time**, same as above. |
| `SENTRY_DSN` | no | (none) | Reserved. See `src/instrumentation.ts` to wire Sentry. |
| `PORT` / `HOSTNAME` | no | `3000` / `0.0.0.0` | Listening address inside the container. |

While the feature flags are off, the UI shows "Coming soon" and the API answers `503 FEATURE_UNAVAILABLE`.

## 3. Database migrations

- Migrations live in `prisma/migrations` and are applied with `prisma migrate deploy`. This only applies pending migrations and never resets data.
- With compose, every `up` runs the `migrate` service before the app starts. To run it by hand:
  `docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate`
- Without compose, run the migrate image as a one-off job before rolling out the new app image:
  `docker run --rm -e DATABASE_URL=... business-management-migrate`
- The runtime image has no Prisma CLI on purpose. The CLI is a devDependency, so it stays out of the production dependency audit and the image stays small.
- Back up the database before every migration (next section).

## 4. Backups

`scripts/backupDb.sh` writes a compressed `pg_dump` (custom format) named `<db>-YYYYmmdd-HHMMSS.dump`, keeps the newest `BACKUP_KEEP` dumps (default 14) and deletes older ones. The dumps are created owner-only (`umask 077`), because they contain all business data.

```bash
scripts/backupDb.sh                                        # the compose `postgres` service
BACKUP_DIR=/srv/backups BACKUP_KEEP=30 scripts/backupDb.sh
DATABASE_URL=postgresql://user:pass@db-host:5432/business_management scripts/backupDb.sh   # needs pg_dump 16+ locally
```

Nightly cron (03:15, Bogotá time on the host), with a log:

```cron
15 3 * * * cd /srv/business-management && BACKUP_DIR=/srv/backups scripts/backupDb.sh >> /var/log/bm-backup.log 2>&1
```

Copy the backup folder off the machine too, for example `aws s3 sync /srv/backups s3://my-backups/bm/` or `rclone`. A backup kept on the same disk doesn't survive losing that disk.

### Restore

```bash
docker compose -f docker-compose.prod.yml stop app
scripts/restoreDb.sh /srv/backups/business_management-20261219-031500.dump   # asks you to type the DB name
docker compose -f docker-compose.prod.yml start app
```

`restoreDb.sh` drops and recreates every object in the target database, in a single transaction that stops at the first error. Set `CONFIRM=<db name>` to skip the prompt in automation.

### Restore drill (do it monthly)

A backup you have never restored is a hope, not a backup. Restore the latest dump into a scratch database and check it:

```bash
# bm_admin is the default DB_USER; use yours if you changed it.
docker compose -f docker-compose.prod.yml exec postgres createdb -U bm_admin bm_restore_drill
DB_DATABASE=bm_restore_drill CONFIRM=bm_restore_drill scripts/restoreDb.sh "$(ls -1t /srv/backups/*.dump | head -1)"
docker compose -f docker-compose.prod.yml exec postgres psql -U bm_admin -d bm_restore_drill \
  -c 'select count(*) as transactions, max("createdAt") as latest from "Transaction";'
docker compose -f docker-compose.prod.yml exec postgres dropdb -U bm_admin bm_restore_drill
```

The counts and the latest date should match production as of the backup time.

The mock S3 and mail data (`appdata` volume) aren't in the database dump. If you rely on the mock storage, back up that volume as well, for example with `docker run --rm -v business-management_appdata:/data -v /srv/backups:/out alpine tar czf /out/appdata-$(date +%F).tgz -C /data .`.

## 5. Health check

`GET /api/health` is public and returns:

- `200 {"status":"ok","db":"ok","version":"…","uptime":123}` when the database answers within 2 s;
- `503 {"status":"error","db":"down",…}` otherwise.

The response is `Cache-Control: no-store` and reveals nothing sensitive. The image's `HEALTHCHECK` calls it every 30 s. Point your load balancer or uptime monitor at the same URL.

## 6. Logs

- In production the app logs **one JSON object per line** to stdout/stderr (`src/server/log.ts`). Uncaught server errors are logged as `request.error`, with the route, method, path and error, but never headers, cookies or bodies.
- `docker compose -f docker-compose.prod.yml logs -f app` follows them. Compose rotates them (`json-file`, 5 × 10 MB). Ship them to CloudWatch, Loki or Datadog with your platform's log driver.
- With `MAIL_DRIVER=mock`, emails aren't sent. The `[mock-mail]` log line has the link, and the message is saved under `/app/.data/mail-outbox` in the `appdata` volume.

## 7. Housekeeping

The app server cleans up after itself, so no cron job is needed. About a minute after start-up, and then every `MAINTENANCE_INTERVAL_HOURS` (default 24), it deletes:

- expired sessions, and used or expired password-reset and email-verification tokens;
- stale rate-limit counters;
- product photos uploaded more than a day ago but never attached to a product (metadata and object);
- activity-log entries older than `AUDIT_RETENTION_DAYS` (default 730; `0` keeps them forever).

Each run logs one `maintenance.done` line with the counts. Every step is idempotent, so several app instances running it at the same time is harmless. To run it from an external scheduler instead, set `MAINTENANCE_INTERVAL_HOURS=0` and run `npm run maintenance` from a checkout of the repository with `DATABASE_URL` set (the runtime image doesn't include the script runner).

## 8. Security headers

`next.config.ts` sends these headers on every response:

- Content-Security-Policy: `default-src 'self'`, `frame-ancestors 'none'`, and no third-party origins;
- `X-Content-Type-Options: nosniff`;
- `Referrer-Policy: strict-origin-when-cross-origin`;
- `X-Frame-Options: DENY`;
- a restrictive `Permissions-Policy` (the camera is allowed only for the app's own barcode scanner);
- `Strict-Transport-Security` (2 years, production only).

The `X-Powered-By` header is disabled.

If you add a third-party service (analytics, Sentry, an S3 or CDN domain for images), extend the CSP in `next.config.ts`, or the browser will block it. Your reverse proxy shouldn't add a second, conflicting CSP. Once you're sure every subdomain is HTTPS, consider submitting the domain to the HSTS preload list.

## 9. Web analytics (Vercel only)

On Vercel, `src/components/webAnalytics.tsx` loads [Vercel Web Analytics](https://vercel.com/docs/analytics), which counts visitors and page views. Turn it on in the project's **Analytics** tab, then redeploy: deployments made before that don't serve the script. It is served from the app's own domain, so the CSP needs no changes. Outside Vercel (development, Docker) nothing is loaded.

`redactUrl` (`src/lib/analytics.ts`) removes query strings and record ids from every URL before it is sent, because they can hold reset tokens, client names or searches. Never put customer or business data in a custom event.

## 10. Upgrade checklist

1. Read the changes since your deployed version. Look especially for new migrations in `prisma/migrations` and new environment variables in `.env.example`.
2. Back up: `scripts/backupDb.sh`. Confirm that the new file exists and isn't tiny.
3. Add any new environment variables to `.env.production`. If a `NEXT_PUBLIC_*` flag changed, it requires a rebuild.
4. Build: `docker compose -f docker-compose.prod.yml --env-file .env.production build`. Set `APP_VERSION` to tag the images.
5. Deploy: `docker compose -f docker-compose.prod.yml --env-file .env.production up -d`. This migrates first, then restarts the app.
6. Verify:
   - `curl -fsS https://app.example.com/api/health` returns `"status":"ok"` and the new `version`;
   - you can sign in, record a test sale and see it in Balance;
   - `docker compose logs app` shows no `request.error` lines.
7. Roll back if needed. Redeploy the previous image tag. If the new migration isn't backward compatible, restore the backup from step 2 (see Restore).
8. Every month: run the restore drill and `npm audit --omit=dev`, and update the base image (`node:24-alpine`, `postgres:16-alpine`).
