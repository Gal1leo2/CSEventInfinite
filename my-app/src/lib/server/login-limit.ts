import { and, eq, gt, gte, sql } from 'drizzle-orm';
import { db } from './db';
import { loginAttempts } from './db/schema';

// Ten wrong passwords from one address lock it out until the window ends. Counted in the
// database because each request may land on a different serverless instance.
const MAX_FAILURES = 10;
const WINDOW = sql`now() + interval '15 minutes'`;

export async function isLockedOut(ip: string): Promise<boolean> {
	const rows = await db()
		.select({ ip: loginAttempts.ip })
		.from(loginAttempts)
		.where(
			and(
				eq(loginAttempts.ip, ip),
				gte(loginAttempts.failures, MAX_FAILURES),
				gt(loginAttempts.resets_at, sql`now()`)
			)
		);
	return rows.length > 0;
}

export async function recordFailure(ip: string): Promise<void> {
	const expired = sql`${loginAttempts.resets_at} <= now()`;
	await db()
		.insert(loginAttempts)
		.values({ ip, failures: 1, resets_at: WINDOW })
		.onConflictDoUpdate({
			target: loginAttempts.ip,
			set: {
				failures: sql`case when ${expired} then 1 else ${loginAttempts.failures} + 1 end`,
				resets_at: sql`case when ${expired} then ${WINDOW} else ${loginAttempts.resets_at} end`
			}
		});
}

export async function clearFailures(ip: string): Promise<void> {
	await db().delete(loginAttempts).where(eq(loginAttempts.ip, ip));
}
