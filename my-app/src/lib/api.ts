import Wretch from 'wretch';

// The Elysia app in $lib/server/api, served by this same site.
export const API = '/api';

// CSRF tokens expire after an hour, so every request fetches a fresh one.
export async function csrf(): Promise<string> {
	try {
		const res = await Wretch(`${API}/user/csrf-token`).get().json<{ csrfToken: string }>();
		return res.csrfToken;
	} catch (error) {
		console.error('Failed to fetch CSRF token:', error);
		throw new Error('Failed to fetch CSRF token');
	}
}

export const adminToken = (): string | null => localStorage.getItem('auth');

export function getErrorMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	return String(error);
}
