import type { RequestHandler } from './$types';
import { api } from '$lib/server/api';

export const fallback: RequestHandler = ({ request }) => api.handle(request);
