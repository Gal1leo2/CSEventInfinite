import { asc, eq } from 'drizzle-orm';
import { Elysia, t } from 'elysia';
import { db } from '$lib/server/db';
import { admins, enrollments } from '$lib/server/db/schema';
import { clearFailures, isLockedOut, recordFailure } from '$lib/server/login-limit';
import { verifyPassword } from '$lib/server/password';
import { readAdminToken, signAdminToken } from '$lib/server/tokens';
import { requireAdmin } from './guards';

export const adminRoutes = new Elysia({ prefix: '/admin' })
	.post(
		'/login',
		async ({ body, headers, status }) => {
			// Vercel sets this header itself, so a caller can't forge it.
			const ip = headers['x-real-ip'] ?? 'unknown';
			if (await isLockedOut(ip)) {
				return status(429, { message: 'Too many attempts. Try again in 15 minutes.' });
			}
			const [admin] = await db().select().from(admins).where(eq(admins.username, body.username));
			if (!admin || !(await verifyPassword(body.password, admin.password_hash))) {
				await recordFailure(ip);
				return status(404, { message: 'Invalid credentials' });
			}
			await clearFailures(ip);
			const token = await signAdminToken({
				id: admin.id,
				username: admin.username,
				role: admin.role
			});
			return { token, message: 'Login successful' };
		},
		{
			body: t.Object({
				username: t.String({ minLength: 1, maxLength: 200 }),
				password: t.String({ minLength: 1, maxLength: 200 })
			})
		}
	)
	.post('/auth', async ({ headers, status }) => {
		const user = await readAdminToken(headers.authorization);
		return user ? { message: 'Authorized', user } : status(401, { message: 'Unauthorized' });
	})
	.get('/students', () => db().select().from(enrollments).orderBy(asc(enrollments.id)), {
		beforeHandle: requireAdmin
	});
