import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// Stored as "scrypt:<salt hex>:<key hex>".
const KEY_LENGTH = 64;

const derive = (password: string, salt: Buffer) =>
	new Promise<Buffer>((resolve, reject) =>
		scrypt(password, salt, KEY_LENGTH, (error, key) => (error ? reject(error) : resolve(key)))
	);

export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	return `scrypt:${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [scheme, salt, key] = stored.split(':');
	if (scheme !== 'scrypt' || !salt || !key) return false;
	const expected = Buffer.from(key, 'hex');
	if (expected.length !== KEY_LENGTH) return false;
	return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), expected);
}
