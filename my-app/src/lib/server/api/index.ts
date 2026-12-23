import { cors } from '@elysiajs/cors';
import { Elysia } from 'elysia';
import { adminRoutes } from './admin';
import { certificateRoutes } from './certificates';
import { courseRoutes } from './courses';

// The whole backend, served by src/routes/api/[...path]/+server.ts.
export const api = new Elysia({ prefix: '/api' })
	// This site calls the API on its own origin; scievent is the one other site that uses it.
	.use(
		cors({
			origin: ['https://scievent.cskmitl.com'],
			methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
			allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
		})
	)
	.onError(({ code, error, status }) => {
		if (code === 'NOT_FOUND') return status(404, { message: 'Not found' });
		if (code === 'VALIDATION' || code === 'PARSE') {
			return status(400, { message: 'Invalid request' });
		}
		// Driver errors carry the query and its parameters, so they stay in the server log.
		console.error(error);
		return status(500, { message: 'Something went wrong' });
	})
	.get('/', () => ({ message: 'CSEvent API is running' }))
	.use(adminRoutes)
	.use(courseRoutes)
	.use(certificateRoutes);
