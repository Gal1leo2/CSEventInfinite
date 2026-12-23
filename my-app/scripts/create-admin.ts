// Adds an admin account, or resets its password if the username exists.
//   pnpm admin:create <username> [admin|staff]
// The password is read from the prompt (or piped in), so it stays out of shell history.
import { createInterface } from 'node:readline/promises';
import { neon } from '@neondatabase/serverless';
import { hashPassword } from '../src/lib/server/password';

const [username, role = 'admin'] = process.argv.slice(2);
if (!username || !['admin', 'staff'].includes(role)) {
	console.error('Usage: pnpm admin:create <username> [admin|staff]');
	process.exit(1);
}
if (!process.env.DATABASE_URL) {
	console.error('DATABASE_URL must be set');
	process.exit(1);
}

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const password = await prompt.question('Password: ');
prompt.close();
if (password.length < 8) {
	console.error('Use at least 8 characters');
	process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
await sql`
	insert into admin_cs (username, password_hash, role)
	values (${username}, ${await hashPassword(password)}, ${role})
	on conflict (username) do update
	set password_hash = excluded.password_hash, role = excluded.role`;
console.log(`Saved ${role} account "${username}"`);
