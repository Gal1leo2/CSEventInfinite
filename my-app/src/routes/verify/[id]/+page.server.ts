import type { PageServerLoad } from './$types';
import { findCertificate } from '$lib/server/certificates';

export interface VerifiedCertificate {
	id: string;
	certificate_number: string | null;
	recipient_name: string;
	student_id: string | null;
	issue_date: string | null;
	status: string | null;
	has_pdf: boolean;
}

export const load: PageServerLoad = async ({ params }) => {
	const id = params.id;
	const data = await findCertificate(id);
	if (!data) return { id, certificate: null };

	// Only what the public page shows. The row also carries the raw CSV import and
	// storage paths, which stay on the server.
	const certificate: VerifiedCertificate = {
		id: data.id,
		certificate_number: data.certificate_number,
		recipient_name: data.recipient_name,
		student_id: data.student_id,
		issue_date: data.issue_date,
		status: data.status,
		has_pdf: Boolean(data.certificate_pdf_url)
	};
	return { id, certificate };
};
