import { asc, eq } from 'drizzle-orm';
import { Elysia, t } from 'elysia';
import { db } from '$lib/server/db';
import { admins, enrollments } from '$lib/server/db/schema';
import { verifyPassword } from '$lib/server/password';
import { readAdminToken, signAdminToken } from '$lib/server/tokens';
import { requireAdmin } from './guards';

export const adminRoutes = new Elysia({ prefix: '/admin' })
	.post(
		'/login',
		async ({ body, status }) => {
			const [admin] = await db().select().from(admins).where(eq(admins.username, body.username));
			if (!admin || !(await verifyPassword(body.password, admin.password_hash))) {
				return status(404, { message: 'Invalid credentials' });
			}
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
