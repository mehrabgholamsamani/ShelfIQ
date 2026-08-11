import type { Prisma, PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { IssueService } from "./issue.service.js";

describe("persistent issue deduplication", () => {
  it("does not increment or append an event when the scan occurrence already exists", async () => {
    const issue = {
      findUnique: vi.fn(async () => ({ id: "i1", events: [{ id: "e1" }] })),
      update: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(async () => []),
    };
    const issueEvent = { create: vi.fn() };
    const service = new IssueService({} as PrismaClient);
    await service.record(
      { issue, issueEvent } as unknown as Prisma.TransactionClient,
      {
        id: "scan1",
        storeId: "store1",
        categoryId: "cat1",
        observedAt: new Date(),
      },
      [
        {
          dedupKey: "key",
          type: "LOW_FACINGS",
          severity: "MEDIUM",
          productId: "p1",
          categoryId: "cat1",
          observedValue: 1,
          targetValue: 3,
          message: "gap",
        },
      ],
    );
    expect(issue.update).not.toHaveBeenCalled();
    expect(issueEvent.create).not.toHaveBeenCalled();
  });
  it("uses application observations to record a verified resolution", async () => {
    const issue = {
      findUnique: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(async () => [
        {
          id: "i1",
          type: "LOW_FACINGS",
          productId: "p1",
          observedValue: 1,
          targetValue: 4,
        },
      ]),
    };
    const issueEvent = { create: vi.fn(async () => ({})) };
    const service = new IssueService({} as PrismaClient);
    await service.record(
      { issue, issueEvent } as unknown as Prisma.TransactionClient,
      {
        id: "scan-after",
        storeId: "store1",
        categoryId: "cat1",
        observedAt: new Date(),
        verificationRouteStopId: "stop1",
        productFacings: { p1: 4 },
        shelfShare: 40,
      },
      [],
    );
    expect(issue.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "RESOLVED" } }),
    );
    expect(JSON.stringify(issueEvent.create.mock.calls[0])).toContain(
      '"type":"VERIFIED_RESOLUTION"',
    );
    expect(JSON.stringify(issueEvent.create.mock.calls[0])).toContain(
      '"beforeValue":1,"afterValue":4',
    );
  });
});
