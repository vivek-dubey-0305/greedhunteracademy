ALTER TABLE "audit_logs" ADD COLUMN "city" varchar(100);--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "region" varchar(100);--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "country" varchar(100);--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "country_code" varchar(10);--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "zip_code" varchar(20);--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "latitude" varchar(20);--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "longitude" varchar(20);