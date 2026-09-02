CREATE TYPE "public"."time_entry_approval" AS ENUM('pending', 'approved');--> statement-breakpoint
ALTER TABLE "time_entries" ADD COLUMN "activity" text;--> statement-breakpoint
ALTER TABLE "time_entries" ADD COLUMN "approval_status" time_entry_approval DEFAULT 'pending' NOT NULL;