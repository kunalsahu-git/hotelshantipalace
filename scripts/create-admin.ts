/**
 * Create (or reset the password of) an admin account.
 *
 *   npm run admin:create -- you@example.com "Your Name"
 *
 * The password is read from the ADMIN_PASSWORD env var or prompted for (not echoed to history).
 * Sign-up is disabled in the app, so this script is the only way to add staff logins.
 */
import { createInterface } from 'node:readline/promises';
import { eq } from 'drizzle-orm';
import { auth } from '../src/lib/auth';
import { db, pool } from '../src/db';
import { user, account } from '../src/db/schema';

async function prompt(question: string) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim();
}

async function main() {
  const [emailArg, ...nameParts] = process.argv.slice(2);
  const email = (emailArg || (await prompt('Email: '))).toLowerCase();
  const name = nameParts.join(' ') || email.split('@')[0];
  const password = process.env.ADMIN_PASSWORD || (await prompt('Password (min 10 chars): '));

  if (!email.includes('@')) throw new Error('Invalid email.');
  if (password.length < 10) throw new Error('Password must be at least 10 characters.');

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);

  const [existing] = await db.select().from(user).where(eq(user.email, email)).limit(1);

  if (existing) {
    await db
      .update(account)
      .set({ password: hash })
      .where(eq(account.userId, existing.id));
    console.log(`Updated password for ${email}`);
  } else {
    const userId = crypto.randomUUID();
    await db.insert(user).values({ id: userId, email, name, emailVerified: true });
    await db.insert(account).values({
      id: crypto.randomUUID(),
      userId,
      providerId: 'credential',
      accountId: userId,
      password: hash,
    });
    console.log(`Created admin ${email}`);
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
