ALTER TYPE "IssueEventType" ADD VALUE 'ADDED_TO_ROUTE';
ALTER TYPE "IssueEventType" ADD VALUE 'FIELD_REP_ARRIVED';
ALTER TYPE "IssueEventType" ADD VALUE 'VERIFICATION_SCAN';
ALTER TYPE "IssueEventType" ADD VALUE 'VERIFIED_RESOLUTION';

CREATE TYPE "RouteStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED');
CREATE TYPE "RouteStopStatus" AS ENUM ('PENDING', 'ARRIVED', 'COMPLETED', 'SKIPPED');

ALTER TABLE "stores"
  ADD COLUMN "priority_weight" DECIMAL(3,2) NOT NULL DEFAULT 0.5,
  ADD CONSTRAINT "stores_priority_weight_check" CHECK ("priority_weight" BETWEEN 0 AND 1);

ALTER TABLE "products"
  ADD COLUMN "priority_weight" DECIMAL(3,2) NOT NULL DEFAULT 0.5,
  ADD CONSTRAINT "products_priority_weight_check" CHECK ("priority_weight" BETWEEN 0 AND 1);

CREATE TABLE "field_routes" (
  "id" TEXT NOT NULL,
  "status" "RouteStatus" NOT NULL DEFAULT 'PLANNED',
  "starting_latitude" DECIMAL(9,6) NOT NULL,
  "starting_longitude" DECIMAL(9,6) NOT NULL,
  "starting_label" TEXT NOT NULL,
  "available_minutes" INTEGER NOT NULL,
  "max_stores" INTEGER NOT NULL,
  "region" TEXT,
  "minimum_opportunity_score" DECIMAL(5,2),
  "total_distance_km" DECIMAL(8,2) NOT NULL,
  "estimated_duration_minutes" INTEGER NOT NULL,
  "opportunity_addressed" DECIMAL(8,2) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "started_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  CONSTRAINT "field_routes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "route_stops" (
  "id" TEXT NOT NULL,
  "route_id" TEXT NOT NULL,
  "store_id" TEXT NOT NULL,
  "stop_order" INTEGER NOT NULL,
  "opportunity_score" DECIMAL(5,2) NOT NULL,
  "status" "RouteStopStatus" NOT NULL DEFAULT 'PENDING',
  "distance_from_previous_km" DECIMAL(8,2) NOT NULL,
  "travel_minutes" INTEGER NOT NULL,
  "service_minutes" INTEGER NOT NULL DEFAULT 30,
  "score_snapshot" JSONB NOT NULL,
  "selection_reasons" JSONB NOT NULL,
  "verification_scan_id" TEXT,
  "arrived_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "route_stops_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "route_stop_issues" (
  "route_stop_id" TEXT NOT NULL,
  "issue_id" TEXT NOT NULL,
  "issue_score" DECIMAL(5,2) NOT NULL,
  "score_components" JSONB NOT NULL,
  "reasons" JSONB NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "route_stop_issues_pkey" PRIMARY KEY ("route_stop_id", "issue_id")
);

ALTER TABLE "issue_events"
  ADD COLUMN "route_stop_id" TEXT,
  ADD COLUMN "dedup_key" TEXT,
  ADD COLUMN "before_value" DECIMAL(8,2),
  ADD COLUMN "after_value" DECIMAL(8,2);

CREATE INDEX "field_routes_status_created_at_idx" ON "field_routes"("status", "created_at" DESC);
CREATE UNIQUE INDEX "route_stops_verification_scan_id_key" ON "route_stops"("verification_scan_id");
CREATE UNIQUE INDEX "route_stops_route_id_stop_order_key" ON "route_stops"("route_id", "stop_order");
CREATE UNIQUE INDEX "route_stops_route_id_store_id_key" ON "route_stops"("route_id", "store_id");
CREATE INDEX "route_stops_route_id_status_stop_order_idx" ON "route_stops"("route_id", "status", "stop_order");
CREATE INDEX "route_stops_store_id_status_idx" ON "route_stops"("store_id", "status");
CREATE INDEX "route_stop_issues_issue_id_idx" ON "route_stop_issues"("issue_id");
CREATE UNIQUE INDEX "issue_events_dedup_key_key" ON "issue_events"("dedup_key");
CREATE INDEX "issue_events_route_stop_id_idx" ON "issue_events"("route_stop_id");

ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "field_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_verification_scan_id_fkey" FOREIGN KEY ("verification_scan_id") REFERENCES "shelf_images"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "route_stop_issues" ADD CONSTRAINT "route_stop_issues_route_stop_id_fkey" FOREIGN KEY ("route_stop_id") REFERENCES "route_stops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "route_stop_issues" ADD CONSTRAINT "route_stop_issues_issue_id_fkey" FOREIGN KEY ("issue_id") REFERENCES "issues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "issue_events" ADD CONSTRAINT "issue_events_route_stop_id_fkey" FOREIGN KEY ("route_stop_id") REFERENCES "route_stops"("id") ON DELETE SET NULL ON UPDATE CASCADE;
