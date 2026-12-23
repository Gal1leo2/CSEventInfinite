import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { findCertificate } from '$lib/server/certificates';
import { storage } from '$lib/server/storage';

// Storage writes the filename into a Content-Disposition header, so keep it ASCII.
const asciiSlug = (value: string) =>
	value
		.replace(/[^A-Za-z0-9._-]+/g, '_')
		.replace(/^_+|_+$/g, '')
		.slice(0, 80);

export const GET: RequestHandler = async ({ params }) => {
	const cert = await findCertificate(params.id);
	if (!cert?.certificate_pdf_url) error(404, 'Certificate not found');

	const label =
		asciiSlug(cert.recipient_name) || asciiSlug(cert.certificate_number ?? '') || cert.id;

	// A short-lived link to the private bucket; the browser downloads straight from storage.
	const { data, error: signError } = await storage()
		.from('certificates')
		.createSignedUrl(cert.certificate_pdf_url, 60, { download: `certificate-${label}.pdf` });

	if (signError || !data) error(502, 'Could not prepare the download');
	redirect(303, data.signedUrl);
};
