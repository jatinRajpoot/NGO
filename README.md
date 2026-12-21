# GSDD Foundation

Public website plus authenticated member, donor, team, coordinator, and admin portals for the Global Skills & Digital Development Foundation.

**Stack:** Next.js (App Router, React server components) on Node.js 22, with Neon PostgreSQL (`DATABASE_URL` via `pg`) for transactional collections and shared rate limits, plus Google Cloud Storage (`GALLERY_BUCKET`) for durable binary media uploads. Six production dependencies (`next`, `react`, `react-dom`, `lucide-react`, `@google-cloud/storage`, `pg`) and one dev dependency (`@playwright/test`). No static export — the Next.js server runtime is required.

## Quick start

```sh
npm ci            # install locked dependencies
cp .env.example .env.local   # then fill in secrets (see Environment)
npm run dev       # local development server
```

Copy `.env.example` to `.env.local` and configure admin credentials to use `/admin/`. The public website remains available when admin credentials are absent; administration fails closed.

## Environment

| Variable | Required | Notes |
| --- | --- | --- |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` | Admin login | Hash via `node scripts/create-admin-password.mjs` (scrypt `salt:hash`). |
| `ADMIN_SESSION_SECRET`, `PORTAL_SESSION_SECRET`, `TEAM_SESSION_SECRET` | Production | HMAC signing keys, **32+ characters each**; app fails fast naming the variable when missing/short in production. Fallback chain applies outside production only. |
| `DATABASE_URL` | Production (recommended) | Neon PostgreSQL pooled connection string (`postgres://...?sslmode=require`). Stores all application JSON collections with CAS versioning (`app_collections`) and shared multi-instance rate limits (`rate_limits`). Optional `DB_POOL_MAX` tunes pool size (default `6`). Migrate existing GCS JSON collections via `node scripts/migrate-gcs-to-neon.mjs`. |
| `GALLERY_BUCKET` | Production | GCS bucket for uploaded gallery/post/member binary media (and fallback collection storage when `DATABASE_URL` is unset). Writes fail closed in production if neither `DATABASE_URL` nor `GALLERY_BUCKET` is configured. Local dev falls back to `.data/`. |
| `ENABLE_SANDBOX_PAYMENTS` | No | Sandbox checkout simulation; disabled in production unless `true`. Never creates real donations/receipts/mandates. |
| `ENABLE_DEMO_SEED_DATA` (`GSDD_DEMO_DATA=1` legacy) | No | Demo seed data; production starts with empty collections unless enabled. Never enable with real data. |
| `RESEND_API_KEY` + `NOTIFICATION_FROM_EMAIL`, or `NOTIFICATION_WEBHOOK_URL` | Recovery only | One delivery path for password-reset codes (30-min expiry, hashed, single-use). Without either, the UI directs members to the office. |

See [.env.example](.env.example) for generation commands and security notes, and [docs/admin-gallery-setup.md](docs/admin-gallery-setup.md) for admin/gallery IAM, rotation, and backup guidance.

## Commands

```sh
npm run check        # syntax-parse all app/scripts/tests sources
npm run lint         # zero-dep invariant linter (scripts/lint-source.mjs)
npm run test:waves   # wave unit suites A1, A2, B1, B2, B3, D
npm run build        # production build
npm run test:smoke   # characterization smoke (source + store level)
npm run test:admin / test:storage / test:public / test:review / test:features
npx playwright install chromium && npm run test:ui
npm audit --omit=dev
```

Run release checks sequentially with no other Next process using this checkout; UI regression tests start a temporary production server on port 3100 (`BASE_URL` overrides). Screenshots/traces land in the ignored `test-results/` directory. `lint` enforces: `target="_blank"` requires `noopener`, `dangerouslySetInnerHTML` only via `sanitizeRichHtml(...)` or JSON-LD, no new empty `catch {}` in `app/lib`/`app/api`, and no demo PAN/secret literals outside gated seed helpers.

## Architecture notes

- **Caching/ISR:** public pages revalidate through `app/lib/revalidate-public.js` (best-effort `revalidatePath` wrappers); server-side reads share `app/lib/read-cache.js`. Route transitions show accessible `loading.jsx` states (`role="status"`, `aria-busy`) at root, admin, donor, and member segments.
- **Records & safety:** JSON updates use GCS generation preconditions with read-modify-write retries; new public references are independent of collection length. Member registration/approval/blocking/recovery/login share one account ledger; legacy records import into canonical portal collections on first access (existing portal credentials win; completed imports are marked so deletions are not resurrected). Keep a bucket backup before releases that change stored data.
- **Payments:** sandbox checkout is a simulation only. AutoPay registration stays pending without a verified provider; staff verify actual submitted payments in Donation Management before issuing receipts. No Flask proxy or local port-5000 service is required — the app uses native Next.js certificate APIs. The optional Flask backend remains separate with its own session/security boundaries (`python tests/test_backend_security.py`).

## Production

Production runs on Google Cloud Run: project `aitryout-485605`, region `asia-south1`, service `gsdd-foundation`. [.github/workflows/deploy-cloud-run.yml](.github/workflows/deploy-cloud-run.yml) is the deployment source of truth (Workload Identity Federation → Artifact Registry image tagged by SHA → `gcloud run deploy` on port 8080). **A push to `main` deploys production** — push or dispatch that workflow only when deployment is requested. [.github/workflows/quality.yml](.github/workflows/quality.yml) runs read-only checks (lint, waves, smoke, build, integration, container scan) and never touches Cloud Run. Local login throttling is per-instance; scaled deployments need upstream rate limiting.
