CREATE TYPE "public"."time_entry_activity_action" AS ENUM('created', 'updated', 'approved');--> statement-breakpoint
CREATE TABLE "time_entry_activity" (
	"id" serial PRIMARY KEY NOT NULL,
	"action" time_entry_activity_action NOT NULL,
	"actor_user_id" integer NOT NULL,
	"target_user_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "time_entry_activity" ADD CONSTRAINT "time_entry_activity_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_entry_activity" ADD CONSTRAINT "time_entry_activity_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_entry_activity" ADD CONSTRAINT "time_entry_activity_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;