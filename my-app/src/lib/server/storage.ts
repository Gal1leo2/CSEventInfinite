import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';

let client: SupabaseClient | null = null;

// Certificate PDFs and template images are files, so they stay in Supabase Storage; every
// table lives in Neon. The service-role key must never reach the browser; living under
// $lib/server makes SvelteKit refuse any client-side import.
export function storage(): SupabaseClient['storage'] {
	if (!client) {
		if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
			throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
		}
		client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
			auth: { persistSession: false, autoRefreshToken: false }
		});
	}
	return client.storage;
}
