import "dotenv/config";
import { createAnalyzer } from "./analysis/analyzer-factory.js";
import { loadConfig } from "./config.js";
import { AnalysisWorker } from "./jobs/analysis-worker.js";
import { JobQueue } from "./jobs/job-queue.js";
import { prisma } from "./lib/prisma.js";
import { createStorageProvider } from "./storage/storage-factory.js";

const config = loadConfig();
const queue = new JobQueue(prisma, config.WORKER_ID);
const worker = new AnalysisWorker(
  prisma,
  queue,
  createStorageProvider(config),
  createAnalyzer(config),
);
let running = true;
process.on("SIGTERM", () => {
  running = false;
});
process.on("SIGINT", () => {
  running = false;
});
await queue.recoverStaleJobs();
while (running) {
  const processed = await worker.processNext();
  if (!processed)
    await new Promise((resolve) => setTimeout(resolve, config.WORKER_POLL_MS));
}
await prisma.$disconnect();
