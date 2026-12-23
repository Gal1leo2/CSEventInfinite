import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import { env } from '$env/dynamic/private';

export interface AdminClaims {
	id: number;
	username: string;
	role: string;
}

function secret(): Buffer {
	if (!env.JWT_SECRET) throw new Error('JWT_SECRET must be set');
	return Buffer.from(env.JWT_SECRET);
}

export const signAdminToken = (claims: AdminClaims): Promise<string> =>
	new SignJWT({ ...claims })
		.setProtectedHeader({ alg: 'HS256' })
		.setExpirationTime('24h')
		.sign(secret());

// Returns the claims, or null when the header is missing, forged or expired.
export async function readAdminToken(authorization: string | undefined) {
	const token = authorization?.match(/^Bearer (\S+)$/)?.[1];
	if (!token) return null;
	const key = secret();
	try {
		const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
		return payload;
	} catch {
		return null;
	}
}

// CSRF tokens are signed rather than remembered: each request may land on a different
// serverless instance, so an in-memory list would reject valid tokens.
const CSRF_TTL_MS = 60 * 60 * 1000;

const csrfSignature = (body: string) =>
	createHmac('sha256', secret()).update(`csrf:${body}`).digest('hex');

export function createCsrfToken(): string {
	const body = `${Date.now() + CSRF_TTL_MS}.${randomBytes(16).toString('hex')}`;
	return `${body}.${csrfSignature(body)}`;
}

export function isValidCsrfToken(token: string): boolean {
	const [expires, nonce, signature] = token.split('.');
	if (!expires || !nonce || !signature) return false;
	const given = Buffer.from(signature);
	const expected = Buffer.from(csrfSignature(`${expires}.${nonce}`));
	return (
		given.length === expected.length &&
		timingSafeEqual(given, expected) &&
		Number(expires) > Date.now()
	);
}
