ALTER TYPE "ProcessingStatus" ADD VALUE IF NOT EXISTS 'UPLOADED';
ALTER TYPE "ProcessingStatus" ADD VALUE IF NOT EXISTS 'QUEUED';
CREATE TYPE "ProgressStep" AS ENUM ('UPLOADING', 'QUEUED', 'ANALYZING', 'MATCHING', 'CALCULATING', 'COMPLETE', 'FAILED');
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');
CREATE TYPE "MatchStatus" AS ENUM ('MATCHED', 'LOW_CONFIDENCE', 'UNMATCHED');
CREATE TYPE "AnalyzerSource" AS ENUM ('SEEDED', 'MOCK', 'GEMINI');
CREATE TYPE "IssueType" AS ENUM ('OUT_OF_STOCK', 'LOW_FACINGS', 'ASSORTMENT_GAP', 'SHELF_SHARE_GAP');
CREATE TYPE "IssueSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "IssueStatus" AS ENUM ('OPEN', 'ASSIGNED', 'RESOLVED');
CREATE TYPE "IssueEventType" AS ENUM ('DETECTED', 'STATUS_CHANGED', 'RESOLVED');

ALTER TABLE "shelf_images"
  ADD COLUMN "category_id" TEXT,
  ADD COLUMN "storage_path" TEXT,
  ADD COLUMN "image_mime_type" TEXT,
  ADD COLUMN "image_size_bytes" INTEGER,
  ADD COLUMN "progress_step" "ProgressStep" NOT NULL DEFAULT 'QUEUED',
  ADD COLUMN "analyzer_source" "AnalyzerSource" NOT NULL DEFAULT 'SEEDED',
  ADD COLUMN "safe_error" TEXT,
  ADD COLUMN "availability" DECIMAL(5,2),
  ADD COLUMN "assortment_compliance" DECIMAL(5,2),
  ADD COLUMN "facing_compliance" DECIMAL(5,2),
  ADD COLUMN "shelf_share" DECIMAL(5,2),
  ADD COLUMN "warnings" JSONB,
  ADD COLUMN "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "shelf_images" SET "progress_step" = 'COMPLETE' WHERE "processing_status" = 'COMPLETED';

ALTER TABLE "detections" ALTER COLUMN "product_id" DROP NOT NULL;
ALTER TABLE "detections"
  ADD COLUMN "match_status" "MatchStatus" NOT NULL DEFAULT 'MATCHED',
  ADD COLUMN "candidate_sku" TEXT,
  ADD COLUMN "candidate_product_name" TEXT;

CREATE TABLE "product_aliases" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "product_id" TEXT NOT NULL,
  "normalized_name" TEXT NOT NULL UNIQUE
);
CREATE TABLE "analysis_jobs" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "scan_id" TEXT NOT NULL UNIQUE,
  "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
  "retry_count" INTEGER NOT NULL DEFAULT 0,
  "max_retries" INTEGER NOT NULL DEFAULT 3,
  "available_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "locked_at" TIMESTAMP(3),
  "locked_by" TEXT,
  "error_code" TEXT,
  "error_reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "started_at" TIMESTAMP(3),
  "finished_at" TIMESTAMP(3)
);
CREATE TABLE "issues" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "dedup_key" TEXT NOT NULL UNIQUE,
  "store_id" TEXT NOT NULL,
  "product_id" TEXT,
  "category_id" TEXT,
  "source_scan_id" TEXT NOT NULL,
  "type" "IssueType" NOT NULL,
  "severity" "IssueSeverity" NOT NULL,
  "status" "IssueStatus" NOT NULL DEFAULT 'OPEN',
  "observed_value" DECIMAL(8,2),
  "target_value" DECIMAL(8,2),
  "first_seen_at" TIMESTAMP(3) NOT NULL,
  "last_seen_at" TIMESTAMP(3) NOT NULL,
  "occurrence_count" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "issue_events" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "issue_id" TEXT NOT NULL,
  "scan_id" TEXT,
  "type" "IssueEventType" NOT NULL,
  "observed_value" DECIMAL(8,2),
  "target_value" DECIMAL(8,2),
  "message" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "shelf_images_processing_status_created_at_idx" ON "shelf_images"("processing_status", "created_at");
CREATE INDEX "shelf_images_category_id_idx" ON "shelf_images"("category_id");
CREATE INDEX "product_aliases_product_id_idx" ON "product_aliases"("product_id");
CREATE INDEX "analysis_jobs_status_available_at_created_at_idx" ON "analysis_jobs"("status", "available_at", "created_at");
CREATE INDEX "issues_status_severity_last_seen_at_idx" ON "issues"("status", "severity", "last_seen_at" DESC);
CREATE INDEX "issues_store_id_status_idx" ON "issues"("store_id", "status");
CREATE INDEX "issues_type_status_idx" ON "issues"("type", "status");
CREATE UNIQUE INDEX "issue_events_issue_id_scan_id_type_key" ON "issue_events"("issue_id", "scan_id", "type");
CREATE INDEX "issue_events_issue_id_created_at_idx" ON "issue_events"("issue_id", "created_at");

ALTER TABLE "shelf_images" ADD CONSTRAINT "shelf_images_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id");
ALTER TABLE "product_aliases" ADD CONSTRAINT "product_aliases_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;
ALTER TABLE "analysis_jobs" ADD CONSTRAINT "analysis_jobs_scan_id_fkey" FOREIGN KEY ("scan_id") REFERENCES "shelf_images"("id") ON DELETE CASCADE;
ALTER TABLE "issues" ADD CONSTRAINT "issues_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE;
ALTER TABLE "issues" ADD CONSTRAINT "issues_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;
ALTER TABLE "issues" ADD CONSTRAINT "issues_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL;
ALTER TABLE "issues" ADD CONSTRAINT "issues_source_scan_id_fkey" FOREIGN KEY ("source_scan_id") REFERENCES "shelf_images"("id");
ALTER TABLE "issue_events" ADD CONSTRAINT "issue_events_issue_id_fkey" FOREIGN KEY ("issue_id") REFERENCES "issues"("id") ON DELETE CASCADE;
ALTER TABLE "issue_events" ADD CONSTRAINT "issue_events_scan_id_fkey" FOREIGN KEY ("scan_id") REFERENCES "shelf_images"("id") ON DELETE SET NULL;
