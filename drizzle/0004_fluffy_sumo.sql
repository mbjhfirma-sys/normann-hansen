ALTER TABLE "schedule_activity" DROP CONSTRAINT "schedule_activity_actor_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "schedule_activity" DROP CONSTRAINT "schedule_activity_target_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "schedule_activity" DROP CONSTRAINT "schedule_activity_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "schedule_activity" ADD CONSTRAINT "schedule_activity_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_activity" ADD CONSTRAINT "schedule_activity_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_activity" ADD CONSTRAINT "schedule_activity_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;