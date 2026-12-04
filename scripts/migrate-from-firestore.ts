/**
 * Copy the hotel's data from Firestore into Postgres.
 *
 *   npm run migrate:firestore -- --key ./service-account.json            # preview only (writes nothing)
 *   npm run migrate:firestore -- --key ./service-account.json --commit   # copy into the DATABASE_URL database
 *
 * Options
 *   --key <file>       Firebase service-account JSON (or set GOOGLE_APPLICATION_CREDENTIALS)
 *   --dump <dir>       Also save every collection as JSON (a backup you can keep before switching over)
 *   --from-json <dir>  Read <collection>.json files from a previous --dump instead of connecting to Firestore
 *   --commit           Actually write. Without it the script only reports what it would do.
 *   --overwrite        With --commit: replace rows that already exist (same id) instead of skipping them
 *
 * Safe to re-run. Document ids are kept, so links to bills/bookings stay valid. Staff logins are NOT copied
 * (Firebase passwords can't be moved): create them with `npm run admin:create`.
 * Nothing is ever written to Firestore.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sql, getTableColumns, type Table } from 'drizzle-orm';
import { db, pool } from '../src/db';
import { roomCategories, settings, rooms, guests, bookings, bills, maintenanceTickets, enquiries } from '../src/db/schema';
import { roomCategories as builtInCategories } from '../src/lib/mock-data';
import { transformDoc, plain, toDay, type RawDoc } from './lib/firestore-transform';

type Source = { name: string; docs: { id: string; data: RawDoc }[] };

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const COMMIT = flag('commit');
const OVERWRITE = flag('overwrite');

// Order matters: parents before children (foreign keys).
const PLAN: { name: string; table: Table }[] = [
  { name: 'roomCategories', table: roomCategories },
  { name: 'settings', table: settings },
  { name: 'rooms', table: rooms },
  { name: 'guests', table: guests },
  { name: 'bookings', table: bookings },
  { name: 'bills', table: bills },
  { name: 'maintenanceTickets', table: maintenanceTickets },
  { name: 'enquiries', table: enquiries },
];

async function readFirestore(): Promise<Source[]> {
  const key = opt('key') ?? process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!key) throw new Error('Pass --key <service-account.json> (or set GOOGLE_APPLICATION_CREDENTIALS), or use --from-json <dir>.');
  const { initializeApp, cert } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const account = JSON.parse(readFileSync(resolve(key), 'utf8'));
  const app = initializeApp({ credential: cert(account) });
  const fs = getFirestore(app);
  console.log(`Reading from Firestore project "${account.project_id}" (read-only)…`);
  const out: Source[] = [];
  for (const { name } of PLAN) {
    const snap = await fs.collection(name).get();
    out.push({ name, docs: snap.docs.map((d) => ({ id: d.id, data: plain(d.data()) as RawDoc })) });
  }
  const users = await fs.collection('users').count().get();
  console.log(`(Skipping the "users" collection: ${users.data().count} staff profile(s). Create logins with npm run admin:create.)`);
  return out;
}

function readJson(dir: string): Source[] {
  return PLAN.map(({ name }) => {
    const file = join(resolve(dir), `${name}.json`);
    if (!existsSync(file)) return { name, docs: [] };
    const docs = JSON.parse(readFileSync(file, 'utf8')) as { id: string; data: RawDoc }[];
    return { name, docs };
  });
}

function dump(dir: string, sources: Source[]) {
  mkdirSync(resolve(dir), { recursive: true });
  for (const s of sources) writeFileSync(join(resolve(dir), `${s.name}.json`), JSON.stringify(s.docs, null, 2));
  console.log(`Backup written to ${resolve(dir)} (contains guest data — keep it private).`);
}

const categoryNameById = new Map(builtInCategories.map((c) => [c.id, c.name]));

async function main() {
  const fromJson = opt('from-json');
  const sources = fromJson ? readJson(fromJson) : await readFirestore();
  const dumpDir = opt('dump');
  if (dumpDir) dump(dumpDir, sources);

  const bySource = new Map(sources.map((s) => [s.name, s]));
  const catNames = new Map(categoryNameById);
  const keptIds: Record<string, Set<string>> = {};
  const roomNumberById = new Map<string, string>();
  const report: { name: string; found: number; ready: number; skipped: number }[] = [];
  const problems: string[] = [];
  const ready = new Map<string, Record<string, unknown>[]>();

  for (const { name, table } of PLAN) {
    let docs = bySource.get(name)?.docs ?? [];
    if (name === 'settings') docs = docs.filter((d) => d.id === 'main');
    keptIds[name] = new Set();
    const rows: Record<string, unknown>[] = [];
    const seenRoomNumbers = new Set<string>();

    for (const { id, data } of docs) {
      const fb: Record<string, unknown> = {};
      if (name === 'rooms') {
        fb.floor = '';
        fb.categoryName = catNames.get(String(data.categoryId));
      }
      if (name === 'bookings') {
        fb.numberOfGuests = 1;
        const catId = data.categoryId ?? data.roomTypeId;
        fb.categoryName = catNames.get(String(catId)) ?? catId;
        const ci = toDay(data.checkIn);
        const co = toDay(data.checkOut);
        if (ci && co) fb.numberOfNights = Math.max(1, Math.round((Date.parse(co) - Date.parse(ci)) / 86_400_000));
      }
      if (name === 'maintenanceTickets') {
        fb.raisedBy = 'Admin';
        fb.roomNumber = roomNumberById.get(String(data.roomId));
      }
      if (name === 'settings') fb.hotelName = 'Hotel Shanti Palace';

      const res = transformDoc(name, table, id, data, fb);
      if (!res.ok) {
        problems.push(`${name}/${id}: skipped — ${res.reasons.join('; ')}`);
        continue;
      }
      const row = res.row;
      res.warnings.forEach((w) => problems.push(`${name}/${id}: ${w}`));

      // Relationships: keep the row when an optional link is dangling, drop it when a required one is.
      if (name === 'rooms') {
        const num = String(row.roomNumber);
        if (seenRoomNumbers.has(num)) {
          problems.push(`rooms/${id}: skipped — duplicate room number ${num}`);
          continue;
        }
        seenRoomNumbers.add(num);
        roomNumberById.set(id, num);
      }
      if (name === 'bookings') {
        if (row.guestId && !keptIds.guests.has(String(row.guestId))) {
          problems.push(`bookings/${id}: guest ${row.guestId} not found — link removed`);
          delete row.guestId;
        }
        if (row.roomId && !keptIds.rooms.has(String(row.roomId))) {
          problems.push(`bookings/${id}: room ${row.roomId} not found — link removed`);
          delete row.roomId;
        }
      }
      if (name === 'bills' && !keptIds.bookings.has(String(row.bookingId))) {
        problems.push(`bills/${id}: skipped — booking ${row.bookingId} not found`);
        continue;
      }
      if (name === 'maintenanceTickets' && !keptIds.rooms.has(String(row.roomId))) {
        problems.push(`maintenanceTickets/${id}: skipped — room ${row.roomId} not found`);
        continue;
      }

      keptIds[name].add(id);
      rows.push(row);
    }

    ready.set(name, rows);
    report.push({ name, found: docs.length, ready: rows.length, skipped: docs.length - rows.length });
  }

  console.log('\nCollection            found  ready  skipped');
  for (const r of report) console.log(`${r.name.padEnd(20)} ${String(r.found).padStart(6)} ${String(r.ready).padStart(6)} ${String(r.skipped).padStart(8)}`);
  if (problems.length) {
    console.log(`\n${problems.length} note(s):`);
    problems.slice(0, 50).forEach((p) => console.log(`  - ${p}`));
    if (problems.length > 50) console.log(`  …and ${problems.length - 50} more`);
  }

  if (!COMMIT) {
    console.log('\nPreview only — nothing was written. Re-run with --commit to copy this data into Postgres.');
    return;
  }

  const target = new URL(process.env.DATABASE_URL!);
  console.log(`\nWriting to ${target.hostname}${target.pathname} (${OVERWRITE ? 'overwriting existing rows' : 'skipping rows that already exist'})…`);

  const inserted: Record<string, number> = {};
  await db.transaction(async (tx) => {
    for (const { name, table } of PLAN) {
      const rows = ready.get(name) ?? [];
      const cols = Object.entries(getTableColumns(table)).filter(([k]) => k !== 'id');
      let count = 0;
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        const q = tx.insert(table).values(chunk as never[]);
        const res = OVERWRITE
          ? await q
              .onConflictDoUpdate({
                target: getTableColumns(table).id,
                set: Object.fromEntries(cols.map(([k, c]) => [k, sql.raw(`excluded."${c.name}"`)])) as never,
              })
              .returning({ id: getTableColumns(table).id })
          : await q.onConflictDoNothing().returning({ id: getTableColumns(table).id });
        count += res.length;
      }
      inserted[name] = count;
    }
  });

  console.log('\nCollection            written  already there');
  for (const r of report) console.log(`${r.name.padEnd(20)} ${String(inserted[r.name]).padStart(8)} ${String(r.ready - inserted[r.name]).padStart(14)}`);

  console.log('\nRow counts now in Postgres:');
  for (const { name, table } of PLAN) {
    const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(table)) as { n: number }[];
    console.log(`  ${name.padEnd(20)} ${n}`);
  }
  console.log('\nDone. Next: create staff logins with `npm run admin:create`, then check the admin panel.');
}

main()
  .catch((err) => {
    console.error('\nMigration failed — nothing was written.\n', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
