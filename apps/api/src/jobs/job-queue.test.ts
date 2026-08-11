import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { JobQueue } from "./job-queue.js";

describe("PostgreSQL job claiming", () => {
  it("returns a claimed job only once when the database lock query no longer returns it", async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([
        { id: "j1", scan_id: "s1", retry_count: 0, max_retries: 3 },
      ])
      .mockResolvedValueOnce([]);
    const queue = new JobQueue(
      { $queryRaw: query } as unknown as PrismaClient,
      "worker-test",
    );
    await expect(queue.claim()).resolves.toEqual({
      id: "j1",
      scanId: "s1",
      retryCount: 0,
      maxRetries: 3,
    });
    await expect(queue.claim()).resolves.toBeNull();
    expect(query).toHaveBeenCalledTimes(2);
  });
});
