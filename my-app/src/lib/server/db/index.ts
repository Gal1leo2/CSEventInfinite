import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { env } from '$env/dynamic/private';
import * as schema from './schema';

let client: NeonHttpDatabase<typeof schema> | null = null;

// Created on first use so the build doesn't need DATABASE_URL.
export function db(): NeonHttpDatabase<typeof schema> {
	if (client) return client;
	if (!env.DATABASE_URL) throw new Error('DATABASE_URL must be set');
	client = drizzle(neon(env.DATABASE_URL), { schema });
	return client;
}
