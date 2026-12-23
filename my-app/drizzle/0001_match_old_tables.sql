ALTER TABLE "certificates" ALTER COLUMN "course_id" SET DATA TYPE integer USING "course_id"::integer;--> statement-breakpoint
ALTER TABLE "certificates" ALTER COLUMN "status" SET DEFAULT 'issued';--> statement-breakpoint
ALTER TABLE "certificates" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "certificates" ALTER COLUMN "issue_date" SET DATA TYPE date;--> statement-breakpoint
ALTER TABLE "certificates" ALTER COLUMN "issue_date" SET DEFAULT CURRENT_DATE;--> statement-breakpoint
ALTER TABLE "certificates" ALTER COLUMN "issue_date" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cs_course" ALTER COLUMN "location_seats" SET DEFAULT 50;--> statement-breakpoint
ALTER TABLE "certificate_batches" ADD COLUMN "failed_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "certificate_templates" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "certificate_templates" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_course_id_cs_course_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."cs_course"("course_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_certificate_number_unique" UNIQUE("certificate_number");