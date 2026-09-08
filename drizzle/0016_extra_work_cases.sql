CREATE TYPE "public"."extra_work_status" AS ENUM('open', 'completed');--> statement-breakpoint
CREATE TABLE "extra_work_cases" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"status" "extra_work_status" DEFAULT 'open' NOT NULL,
	"created_by" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "time_entries" ADD COLUMN "extra_work_case_id" integer;--> statement-breakpoint
ALTER TABLE "time_entries" ADD COLUMN "bonus_eligible" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "extra_work_cases" ADD CONSTRAINT "extra_work_cases_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extra_work_cases" ADD CONSTRAINT "extra_work_cases_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_extra_work_case_id_extra_work_cases_id_fk" FOREIGN KEY ("extra_work_case_id") REFERENCES "public"."extra_work_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Data-integrity rule from spec: an entry logged against an extra-work case
-- is never bonus-eligible, and a bonus-eligible entry never carries a case.
-- All pre-existing rows have extra_work_case_id NULL and bonus_eligible TRUE
-- (the column default), so they satisfy this immediately - no backfill needed.
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_bonus_eligibility_check" CHECK (("extra_work_case_id" IS NULL) = ("bonus_eligible" = true));