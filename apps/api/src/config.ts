import { z } from "zod";
import path from "node:path";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default("0.0.0.0"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1),
  SHELF_ANALYZER: z.enum(["mock", "gemini"]).default("mock"),
  GEMINI_API_KEY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.6-flash"),
  UPLOAD_DIR: z.string().default(path.resolve("storage/uploads")),
  STORAGE_PROVIDER: z.enum(["local", "gcs"]).default("local"),
  GCS_BUCKET: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(3).optional(),
  ),
  MAX_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(8 * 1024 * 1024),
  WORKER_POLL_MS: z.coerce.number().int().min(250).default(2000),
  WORKER_ID: z.string().min(1).default(`worker-${process.pid}`),
});

export type AppConfig = z.infer<typeof envSchema>;
export const loadConfig = (): AppConfig => {
  const config = envSchema.parse(process.env);
  if (config.STORAGE_PROVIDER === "gcs" && !config.GCS_BUCKET)
    throw new Error("GCS_BUCKET is required when STORAGE_PROVIDER=gcs");
  return config;
};
