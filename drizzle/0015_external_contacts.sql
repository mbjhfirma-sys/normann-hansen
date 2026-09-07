CREATE TABLE "external_contacts" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"title" text,
	"phone" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
