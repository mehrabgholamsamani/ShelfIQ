import "dotenv/config";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { prisma } from "./lib/prisma.js";
import { AnalyticsService } from "./services/analytics.service.js";
import { CatalogService } from "./services/catalog.service.js";
import { ScanService } from "./services/scan.service.js";
import { createStorageProvider } from "./storage/storage-factory.js";
import { IssueService } from "./issues/issue.service.js";
import { RouteService } from "./routes/route.service.js";
import { StraightLineRoutingProvider } from "./routes/routing-provider.js";

const config = loadConfig();
const analytics = new AnalyticsService(prisma);
const catalog = new CatalogService(prisma, analytics);
const storage = createStorageProvider(config);
const scans = new ScanService(
  prisma,
  storage,
  config.SHELF_ANALYZER === "gemini" ? "GEMINI" : "MOCK",
  config.MAX_UPLOAD_BYTES,
);
const issues = new IssueService(prisma);
const routes = new RouteService(prisma, new StraightLineRoutingProvider());
const app = await buildApp(
  { analytics, catalog, scans, issues, storage, routes },
  config.CORS_ORIGIN,
  config.MAX_UPLOAD_BYTES,
);

const shutdown = async () => {
  await app.close();
  await prisma.$disconnect();
};
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
await app.listen({ port: config.PORT, host: config.HOST });
