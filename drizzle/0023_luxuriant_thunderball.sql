CREATE TABLE "extra_work_case_tags" (
	"id" serial PRIMARY KEY NOT NULL,
	"extra_work_case_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	CONSTRAINT "extra_work_case_tags_extra_work_case_id_project_id_unique" UNIQUE("extra_work_case_id","project_id")
);
--> statement-breakpoint
ALTER TABLE "extra_work_case_tags" ADD CONSTRAINT "extra_work_case_tags_extra_work_case_id_extra_work_cases_id_fk" FOREIGN KEY ("extra_work_case_id") REFERENCES "public"."extra_work_cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extra_work_case_tags" ADD CONSTRAINT "extra_work_case_tags_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;