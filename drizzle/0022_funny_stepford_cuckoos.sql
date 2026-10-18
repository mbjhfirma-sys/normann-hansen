ALTER TABLE "project_photos" ADD COLUMN "task_id" integer;--> statement-breakpoint
ALTER TABLE "project_photos" ADD COLUMN "extra_work_case_id" integer;--> statement-breakpoint
ALTER TABLE "project_photos" ADD CONSTRAINT "project_photos_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_photos" ADD CONSTRAINT "project_photos_extra_work_case_id_extra_work_cases_id_fk" FOREIGN KEY ("extra_work_case_id") REFERENCES "public"."extra_work_cases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- A photo tags to at most one of task_id / extra_work_case_id, never both.
-- All pre-existing rows have both NULL, so this is satisfied immediately -
-- no backfill needed.
ALTER TABLE "project_photos" ADD CONSTRAINT "project_photos_single_tag_check" CHECK (NOT ("task_id" IS NOT NULL AND "extra_work_case_id" IS NOT NULL));