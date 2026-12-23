import { isValidCsrfToken, readAdminToken } from '$lib/server/tokens';

type Headers = Record<string, string | undefined>;

export async function requireAdmin({
	headers,
	set
}: {
	headers: Headers;
	set: { status?: unknown };
}) {
	if (await readAdminToken(headers.authorization)) return;
	set.status = 401;
	return { message: 'Unauthorized' };
}

export function requireCsrf({ headers, set }: { headers: Headers; set: { status?: unknown } }) {
	const token = headers['x-csrf-token'];
	if (token && isValidCsrfToken(token)) return;
	set.status = 403;
	return { error: token ? 'โง่จัง มั่วเลขมายังผิดอะ' : 'มึงจะทำเหี้ยไรคร้าบ ไอเวร' };
}
