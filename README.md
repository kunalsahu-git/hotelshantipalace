# Hotel Shanti Palace

Public website, booking flow and staff admin panel for Hotel Shanti Palace.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind + shadcn/ui · PostgreSQL via Drizzle ORM · Better Auth · Cloudinary (guest ID photos)

Everything you depend on is open source or has a free tier, and the data lives in a standard Postgres database you control.

## Run it locally

```bash
npm install
cp .env.local.example .env.local      # then edit: set BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run db:up                         # local Postgres in Docker
npm run db:migrate                    # create the tables
npm run db:seed                       # optional: put the 4 built-in room categories in the database
ADMIN_PASSWORD='choose-a-long-password' npm run admin:create -- you@example.com "Your Name"
npm run dev                           # http://localhost:9002 (admin: /admin/login)
```

If you run on a different port (e.g. `npx next dev -p 9003`), set `BETTER_AUTH_URL` to match, or login will be rejected.

| Script | What it does |
| --- | --- |
| `npm run db:generate` / `db:migrate` | Create / apply SQL migrations in `drizzle/` after changing `src/db/schema.ts` |
| `npm run db:studio` | Browse the database in a web UI |
| `npm run db:seed` | Add the built-in room categories (safe to repeat) |
| `npm run admin:create -- email "Name"` | Create a staff login, or reset its password. Sign-up is disabled, so this is the only way in |
| `npm run migrate:firestore` | One-off copy of the old Firestore data (below) |

## Copying the old Firestore data

Only needed once, if the hotel already has live data in Firestore. Nothing is ever written to Firestore.

1. Firebase console → Project settings → **Service accounts** → *Generate new private key*. Save it as `service-account.json` in this folder (it is git-ignored). **Delete the key afterwards.**
2. Point `DATABASE_URL` at the empty target database and run `npm run db:migrate`.
3. Preview, with a backup of the raw data:
   ```bash
   npm run migrate:firestore -- --key ./service-account.json --dump ./firestore-export
   ```
   This prints how many documents will be copied and lists anything it will skip (duplicate room numbers, bills whose booking is gone, …). It writes nothing.
4. Copy for real:
   ```bash
   npm run migrate:firestore -- --key ./service-account.json --commit
   ```
   It is safe to repeat; existing rows are skipped (add `--overwrite` to replace them). Document ids are kept, so shared bill links keep working.
5. Staff logins can't be copied (Firebase passwords can't be exported). Create them with `npm run admin:create`.
6. If the Firestore data has no room categories, run `npm run db:seed`.

Booking and bill history is private guest data: keep `firestore-export/` out of git (already ignored) and delete it when you no longer need the backup.

## Going live

To run any one-off command (`db:migrate`, `db:seed`, `admin:create`, `migrate:firestore`) against production instead of local, copy `.env.local` to `.env.neon` (git-ignored), put the production `DATABASE_URL` in it, and prefix the command: `ENV_FILE=.env.neon npm run db:migrate`.

1. **Database (free): [Neon](https://neon.tech).** Create a project, copy the **pooled** connection string (host contains `-pooler`), and use it as `DATABASE_URL` with `?sslmode=require`. For one-off commands like `db:migrate`, Neon recommends the **direct** (non-pooler) connection string; use the pooled one for the running app. Run `ENV_FILE=.env.neon npm run db:migrate` once.
2. **Set the environment variables** on your host: `DATABASE_URL`, `BETTER_AUTH_SECRET` (a new random value), `BETTER_AUTH_URL` (the public https URL), and the three `CLOUDINARY_*` values.
3. Run the migration script and `npm run admin:create` against the production database.
4. Deploy. Any host that runs Node works, since the only external dependencies are Postgres and Cloudinary. Check the host's current free-tier terms: some free plans (for example Vercel Hobby) are for non-commercial use only, and Firebase App Hosting needs a billing account.

Notes for production:
- The public booking/enquiry forms are rate-limited per IP **in memory**. On serverless hosts each instance has its own counter, so treat it as basic spam protection, not a hard limit.
- Neon's free tier pauses an idle database, so the first request after a quiet period can take a moment longer.
- Take regular backups (`pg_dump "$DATABASE_URL" > backup.sql`), since you now own the data.

## Project layout

- `src/app` — pages and API routes (`/api/*`; admin routes under `/api/admin`, all require a staff session)
- `src/db` — Drizzle schema and connection; `drizzle/` — SQL migrations
- `src/server` — server-only helpers (validation, rate limiting, admin resources)
- `src/lib/auth*.ts` — Better Auth setup (server, client, route guard)
- `scripts` — admin creation, seeding, Firestore migration

## Old Firebase setup

The Firebase config files (`firebase.json`, `firestore.rules`, `.firebaserc`, `apphosting.yaml`) were removed. After the cutover, also revoke the Firebase service-account keys and delete `service-account.json` and `firestore-export/` from your machine, and lock down or delete the old Firebase project (its Firestore rules may still accept public writes).
