import type { AppConfig } from "../config.js";
import {
  GcsStorageProvider,
  LocalStorageProvider,
  type StorageProvider,
} from "./image-storage.js";

export const createStorageProvider = (config: AppConfig): StorageProvider =>
  config.STORAGE_PROVIDER === "gcs"
    ? new GcsStorageProvider(config.GCS_BUCKET ?? "")
    : new LocalStorageProvider(config.UPLOAD_DIR);
