import { eq } from 'drizzle-orm';
import { db } from './db';
import { certificates } from './db/schema';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Ids arrive straight from public URLs, and Postgres raises an error on a malformed uuid.
export async function findCertificate(id: string) {
	if (!UUID.test(id)) return null;
	const [certificate] = await db().select().from(certificates).where(eq(certificates.id, id));
	return certificate ?? null;
}
