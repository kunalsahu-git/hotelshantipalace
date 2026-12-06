CREATE TYPE "public"."enquiry_kind" AS ENUM('general', 'group_booking', 'event');--> statement-breakpoint
CREATE TABLE "halls" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"capacity" integer DEFAULT 0 NOT NULL,
	"floating_capacity" integer DEFAULT 0 NOT NULL,
	"features" text[] DEFAULT '{}' NOT NULL,
	"photo_url" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "kind" "enquiry_kind" DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "details" jsonb;