import { eq } from 'drizzle-orm';
import { Elysia, t } from 'elysia';
import { db } from '$lib/server/db';
import { certificateBatches, certificates, certificateTemplates } from '$lib/server/db/schema';
import { storage } from '$lib/server/storage';
import { requireAdmin } from './guards';

const Uuid = t.String({ format: 'uuid' });
const ById = t.Object({ id: Uuid });

const verifyUrl = (request: Request, id: string) => `${new URL(request.url).origin}/verify/${id}`;

export const certificateRoutes = new Elysia({ prefix: '/certificates' })
	.guard({ beforeHandle: requireAdmin })
	// Hands out a one-off upload URL so the (possibly large) template image goes straight
	// from the browser to storage instead of through a size-limited serverless function.
	.post(
		'/template-upload',
		async ({ body, status }) => {
			const safeName = body.file_name.replace(/[^\w.-]+/g, '_');
			const { data, error } = await storage()
				.from('certificate-templates')
				.createSignedUploadUrl(`templates/${Date.now()}-${safeName}`);
			if (error || !data) {
				console.error(error);
				return status(502, { message: 'Could not prepare the template upload' });
			}
			return { path: data.path, signedUrl: data.signedUrl };
		},
		{ body: t.Object({ file_name: t.String({ minLength: 1, maxLength: 200 }) }) }
	)
	// Records the template layout, then opens a batch that the certificates hang off.
	.post(
		'/batches',
		async ({ body }) => {
			const [template] = await db()
				.insert(certificateTemplates)
				.values(body.template)
				.returning({ id: certificateTemplates.id });
			const [batch] = await db()
				.insert(certificateBatches)
				.values({
					batch_name: `Batch ${new Date().toISOString()}`,
					template_id: template.id,
					total_certificates: body.total_certificates
				})
				.returning({ id: certificateBatches.id });
			return { templateId: template.id, batchId: batch.id };
		},
		{
			body: t.Object({
				template: t.Object({
					template_name: t.String({ minLength: 1, maxLength: 200 }),
					template_image_url: t.String({ pattern: '^templates/', maxLength: 300 }),
					name_box_x: t.Number(),
					name_box_y: t.Number(),
					name_box_width: t.Number(),
					name_box_height: t.Number(),
					font_size: t.Number(),
					font_family: t.String({ maxLength: 100 }),
					font_color: t.String({ maxLength: 20 }),
					text_align: t.Union([t.Literal('left'), t.Literal('center'), t.Literal('right')])
				}),
				total_certificates: t.Integer({ minimum: 0 })
			})
		}
	)
	.patch(
		'/batches/:id',
		async ({ params, body, status }) => {
			const updated = await db()
				.update(certificateBatches)
				.set(body)
				.where(eq(certificateBatches.id, params.id))
				.returning({ id: certificateBatches.id });
			return updated.length ? { ok: true } : status(404, { message: 'Batch not found' });
		},
		{
			params: ById,
			body: t.Object({
				status: t.Union([t.Literal('processing'), t.Literal('completed')]),
				successful_count: t.Integer({ minimum: 0 })
			})
		}
	)
	// Creates the certificate row first because its id is baked into the QR code, then
	// returns an upload URL for the PDF the browser is about to render.
	.post(
		'/',
		async ({ body, request, status }) => {
			const bucket = storage().from('certificates');
			const [cert] = await db()
				.insert(certificates)
				.values({
					...body,
					student_id: body.student_id === null ? null : String(body.student_id)
				})
				.returning({ id: certificates.id });

			const { data, error } = await bucket.createSignedUploadUrl(`certificates/${cert.id}.pdf`);
			if (error || !data) {
				console.error(error);
				return status(502, { message: 'Failed to prepare the PDF upload' });
			}
			return { id: cert.id, qrUrl: verifyUrl(request, cert.id), uploadUrl: data.signedUrl };
		},
		{
			body: t.Object({
				batch_id: Uuid,
				template_id: Uuid,
				certificate_number: t.String({ minLength: 1, maxLength: 100 }),
				recipient_name: t.String({ minLength: 1, maxLength: 300 }),
				student_id: t.Nullable(t.Union([t.String({ maxLength: 100 }), t.Number()])),
				course_id: t.Nullable(t.Numeric({ minimum: 1, maximum: 2147483647, multipleOf: 1 })),
				additional_data: t.Record(t.String(), t.Unknown())
			})
		}
	)
	// Called once the browser has uploaded the PDF; links it to the certificate row.
	.patch(
		'/:id',
		async ({ params, request, status }) => {
			const updated = await db()
				.update(certificates)
				.set({
					certificate_pdf_url: `certificates/${params.id}.pdf`,
					qr_code_url: verifyUrl(request, params.id)
				})
				.where(eq(certificates.id, params.id))
				.returning({ id: certificates.id });
			return updated.length ? { ok: true } : status(404, { message: 'Certificate not found' });
		},
		{ params: ById }
	);
