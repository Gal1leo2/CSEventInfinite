import { count, desc, eq } from 'drizzle-orm';
import { Elysia, t } from 'elysia';
import { db } from '$lib/server/db';
import { courses, enrollments } from '$lib/server/db/schema';
import { createCsrfToken } from '$lib/server/tokens';
import { requireAdmin, requireCsrf } from './guards';

const CourseId = t.Integer({ minimum: 1, maximum: 2147483647 });

// is_visible is stored as text, but callers may send either form.
const Course = t.Object({
	course_name: t.String({ minLength: 1 }),
	course_type: t.String({ minLength: 1 }),
	course_date: t.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}' }),
	course_description: t.Optional(t.String()),
	course_lecture: t.String(),
	course_location: t.String(),
	course_img: t.Optional(t.String()),
	course_team: t.Optional(t.String()),
	is_visible: t.Optional(
		t.Union([t.String({ pattern: '^[0-4]$' }), t.Integer({ minimum: 0, maximum: 4 })])
	),
	is_submissionproject: t.Optional(t.Boolean()),
	pastevent: t.Optional(t.Boolean()),
	is_personalcomputer: t.Optional(t.Boolean()),
	location_seats: t.Optional(t.Integer({ minimum: 0, maximum: 100000 }))
});

async function findCourse(id: number) {
	const [course] = await db().select().from(courses).where(eq(courses.course_id, id));
	return course;
}

const publicRoutes = new Elysia()
	.get('/user/csrf-token', ({ set }) => {
		set.headers['cache-control'] = 'no-store';
		return { csrfToken: createCsrfToken() };
	})
	.get('/user/stats', async () => {
		const rows = await db()
			.select({ course_id: enrollments.course_id, total: count() })
			.from(enrollments)
			.groupBy(enrollments.course_id);
		return {
			totalStudents: rows.reduce((sum, row) => sum + row.total, 0),
			enrollmentCounts: Object.fromEntries(rows.map((row) => [String(row.course_id), row.total]))
		};
	})
	.get('/user/getcourse', () => db().select().from(courses).orderBy(desc(courses.course_date)))
	// An array of one: that is the shape callers already read.
	.get(
		'/user/getcourse/:id',
		async ({ params, status }) => {
			const course = await findCourse(params.id);
			return course ? [course] : status(404, { error: 'Course not found' });
		},
		{ params: t.Object({ id: CourseId }) }
	)
	.post(
		'/course/enroll',
		async ({ body, status }) => {
			const course = await findCourse(body.course_id);
			if (!course) return status(404, { message: 'Course not found' });
			const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
			if (course.is_visible !== '1' || course.pastevent || course.course_date < today) {
				return status(400, { message: 'Registration for this course is closed' });
			}
			// The unique constraint decides, so two simultaneous requests can't both get in.
			const [enrollment] = await db()
				.insert(enrollments)
				.values({
					student_id: body.student_id,
					course_id: body.course_id,
					fname: body.fname,
					lname: body.lname,
					laptop: body.laptop,
					student_year: body.stdyear
				})
				.onConflictDoNothing({ target: [enrollments.course_id, enrollments.student_id] })
				.returning();
			return enrollment ?? status(400, { message: 'Student already registered for this course' });
		},
		{
			beforeHandle: requireCsrf,
			body: t.Object({
				student_id: t.String({ minLength: 1, maxLength: 20 }),
				course_id: t.Numeric({ minimum: 1, maximum: 2147483647, multipleOf: 1 }),
				fname: t.String({ minLength: 1, maxLength: 200 }),
				lname: t.String({ minLength: 1, maxLength: 200 }),
				laptop: t.Optional(t.Boolean()),
				stdyear: t.Optional(t.Numeric({ minimum: 0, maximum: 100, multipleOf: 1 }))
			})
		}
	);

const managementRoutes = new Elysia({ prefix: '/course' })
	.guard({ beforeHandle: [requireCsrf, requireAdmin] })
	.post(
		'/create',
		async ({ body, status }) => {
			const { is_visible = '0', ...fields } = body;
			const [course] = await db()
				.insert(courses)
				.values({ ...fields, is_visible: String(is_visible) })
				.returning();
			return status(201, course);
		},
		{ body: Course }
	)
	// The misspelling is part of the public path.
	.put(
		'/update-course-desciption',
		async ({ body, status }) => {
			const [course] = await db()
				.update(courses)
				.set({ course_description: body.course_description })
				.where(eq(courses.course_id, body.course_id))
				.returning();
			return course ?? status(404, { error: 'Course not found' });
		},
		{
			body: t.Object({
				course_id: t.Numeric({ minimum: 1, maximum: 2147483647, multipleOf: 1 }),
				course_description: t.String()
			})
		}
	)
	// Doubles as the general partial update. Only the fields in `Course` are accepted.
	.put(
		'/update-visible/:id',
		async ({ params, body, status }) => {
			if (Object.keys(body).length === 0) {
				return status(400, { message: 'Nothing to update' });
			}
			const { is_visible, ...fields } = body;
			const [course] = await db()
				.update(courses)
				.set(is_visible === undefined ? fields : { ...fields, is_visible: String(is_visible) })
				.where(eq(courses.course_id, params.id))
				.returning();
			return course ?? status(404, { error: 'Course not found' });
		},
		{ params: t.Object({ id: CourseId }), body: t.Partial(Course) }
	)
	// Enrollments go with the course (ON DELETE CASCADE).
	.delete(
		'/delete/:id',
		async ({ params, status }) => {
			const deleted = await db()
				.delete(courses)
				.where(eq(courses.course_id, params.id))
				.returning({ id: courses.course_id });
			return deleted.length
				? { message: 'Course deleted successfully' }
				: status(404, { error: 'Course not found' });
		},
		{ params: t.Object({ id: CourseId }) }
	);

export const courseRoutes = new Elysia().use(publicRoutes).use(managementRoutes);
