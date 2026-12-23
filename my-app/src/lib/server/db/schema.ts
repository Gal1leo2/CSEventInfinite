import { sql } from 'drizzle-orm';
import {
	boolean,
	date,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	unique,
	uuid
} from 'drizzle-orm/pg-core';

export const courses = pgTable('cs_course', {
	course_id: integer().primaryKey().generatedByDefaultAsIdentity(),
	course_name: text().notNull(),
	course_type: text().notNull(),
	course_date: date({ mode: 'string' }).notNull(),
	course_description: text().notNull().default(''),
	course_lecture: text().notNull().default(''),
	course_location: text().notNull().default(''),
	course_img: text().notNull().default(''),
	course_team: text().notNull().default(''),
	// 0 draft, 1 open, 2 closed, 3 archived, 4 archived (legacy)
	is_visible: text().notNull().default('0'),
	is_submissionproject: boolean().notNull().default(false),
	pastevent: boolean().notNull().default(false),
	is_personalcomputer: boolean().notNull().default(false),
	location_seats: integer().notNull().default(50)
});

export const enrollments = pgTable(
	'cs_user',
	{
		id: integer().primaryKey().generatedByDefaultAsIdentity(),
		student_id: text().notNull(),
		course_id: integer()
			.notNull()
			.references(() => courses.course_id, { onDelete: 'cascade' }),
		fname: text().notNull(),
		lname: text().notNull(),
		laptop: boolean().notNull().default(false),
		student_year: integer()
	},
	(t) => [unique('cs_user_course_student_key').on(t.course_id, t.student_id)]
);

export const admins = pgTable('admin_cs', {
	id: integer().primaryKey().generatedByDefaultAsIdentity(),
	username: text().notNull().unique(),
	// scrypt hash, see $lib/server/password
	password_hash: text().notNull(),
	// 'staff' lands on /forcoursestaff after signing in, everyone else on /dev
	role: text().notNull().default('admin')
});

// Failed sign-ins per IP address, see $lib/server/login-limit
export const loginAttempts = pgTable('login_attempts', {
	ip: text().primaryKey(),
	failures: integer().notNull(),
	resets_at: timestamp({ withTimezone: true, mode: 'string' }).notNull()
});

export const certificateTemplates = pgTable('certificate_templates', {
	id: uuid().primaryKey().defaultRandom(),
	template_name: text().notNull(),
	template_image_url: text().notNull(),
	name_box_x: doublePrecision().notNull(),
	name_box_y: doublePrecision().notNull(),
	name_box_width: doublePrecision().notNull(),
	name_box_height: doublePrecision().notNull(),
	font_size: doublePrecision().notNull(),
	font_family: text().notNull(),
	font_color: text().notNull(),
	text_align: text().notNull(),
	is_active: boolean().notNull().default(true),
	created_at: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
	updated_at: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow()
});

export const certificateBatches = pgTable('certificate_batches', {
	id: uuid().primaryKey().defaultRandom(),
	batch_name: text().notNull(),
	template_id: uuid().references(() => certificateTemplates.id),
	total_certificates: integer().notNull().default(0),
	successful_count: integer().notNull().default(0),
	failed_count: integer().notNull().default(0),
	status: text().notNull().default('processing'),
	created_at: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow()
});

export const certificates = pgTable(
	'certificates',
	{
		id: uuid().primaryKey().defaultRandom(),
		batch_id: uuid().references(() => certificateBatches.id),
		template_id: uuid().references(() => certificateTemplates.id),
		certificate_number: text().unique(),
		recipient_name: text().notNull(),
		student_id: text(),
		course_id: integer().references(() => courses.course_id, { onDelete: 'set null' }),
		additional_data: jsonb()
			.$type<Record<string, unknown>>()
			.notNull()
			.default(sql`'{}'::jsonb`),
		certificate_pdf_url: text(),
		qr_code_url: text(),
		status: text().notNull().default('issued'),
		issue_date: date({ mode: 'string' })
			.notNull()
			.default(sql`CURRENT_DATE`),
		created_at: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow()
	},
	(t) => [index('certificates_batch_id_idx').on(t.batch_id)]
);
