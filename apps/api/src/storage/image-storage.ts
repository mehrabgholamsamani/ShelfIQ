import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Storage } from "@google-cloud/storage";

const extensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export type AcceptedImageMime = keyof typeof extensions;

export interface StorageProvider {
  save(
    data: Uint8Array,
    mimeType: AcceptedImageMime,
  ): Promise<{ storagePath: string; imageUrl: string }>;
  read(storagePath: string): Promise<Uint8Array>;
  remove(storagePath: string): Promise<void>;
}

const safeKey = (value: string): string => {
  if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(value))
    throw new Error("Invalid storage key");
  return value;
};

export const mimeForStorageKey = (key: string): AcceptedImageMime =>
  key.endsWith(".png")
    ? "image/png"
    : key.endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";

export class LocalStorageProvider implements StorageProvider {
  constructor(readonly root: string) {}
  async initialize(): Promise<void> {
    await mkdir(this.root, { recursive: true });
  }
  async save(
    data: Uint8Array,
    mimeType: AcceptedImageMime,
  ): Promise<{ storagePath: string; imageUrl: string }> {
    await this.initialize();
    const filename = `${randomUUID()}.${extensions[mimeType]}`;
    await writeFile(path.join(this.root, filename), data, { flag: "wx" });
    return { storagePath: filename, imageUrl: `/uploads/${filename}` };
  }
  async read(storagePath: string): Promise<Uint8Array> {
    const resolved = path.resolve(this.root, safeKey(storagePath));
    const root = path.resolve(this.root);
    if (!resolved.startsWith(`${root}${path.sep}`))
      throw new Error("Stored image path is outside upload root");
    return readFile(resolved);
  }
  async remove(storagePath: string): Promise<void> {
    await unlink(path.resolve(this.root, safeKey(storagePath))).catch(
      () => undefined,
    );
  }
}

export class GcsStorageProvider implements StorageProvider {
  private readonly storage = new Storage();
  constructor(private readonly bucketName: string) {
    if (!bucketName)
      throw new Error("GCS_BUCKET is required when STORAGE_PROVIDER=gcs");
  }
  async save(
    data: Uint8Array,
    mimeType: AcceptedImageMime,
  ): Promise<{ storagePath: string; imageUrl: string }> {
    const key = `${randomUUID()}.${extensions[mimeType]}`;
    await this.storage
      .bucket(this.bucketName)
      .file(`uploads/${key}`)
      .save(Buffer.from(data), {
        resumable: false,
        contentType: mimeType,
        preconditionOpts: { ifGenerationMatch: 0 },
      });
    return { storagePath: key, imageUrl: `/uploads/${key}` };
  }
  async read(storagePath: string): Promise<Uint8Array> {
    const [data] = await this.storage
      .bucket(this.bucketName)
      .file(`uploads/${safeKey(storagePath)}`)
      .download();
    return data;
  }
  async remove(storagePath: string): Promise<void> {
    await this.storage
      .bucket(this.bucketName)
      .file(`uploads/${safeKey(storagePath)}`)
      .delete({ ignoreNotFound: true });
  }
}
