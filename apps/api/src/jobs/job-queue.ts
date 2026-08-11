import { Prisma, type PrismaClient } from "@prisma/client";

export interface ClaimedJob {
  id: string;
  scanId: string;
  retryCount: number;
  maxRetries: number;
}
interface ClaimedRow {
  id: string;
  scan_id: string;
  retry_count: number;
  max_retries: number;
}

export class JobQueue {
  constructor(
    private readonly db: PrismaClient,
    private readonly workerId: string,
  ) {}
  async recoverStaleJobs(): Promise<number> {
    return this.db.$executeRaw(
      Prisma.sql`UPDATE analysis_jobs SET status='QUEUED', locked_at=NULL, locked_by=NULL, available_at=NOW() WHERE status='PROCESSING' AND locked_at < NOW() - INTERVAL '5 minutes'`,
    );
  }
  async claim(): Promise<ClaimedJob | null> {
    const rows = await this.db.$queryRaw<ClaimedRow[]>(Prisma.sql`
      WITH candidate AS (
        SELECT id FROM analysis_jobs WHERE status='QUEUED' AND available_at <= NOW()
        ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
      )
      UPDATE analysis_jobs j SET status='PROCESSING', locked_at=NOW(), locked_by=${this.workerId}, started_at=COALESCE(started_at,NOW())
      FROM candidate WHERE j.id=candidate.id
      RETURNING j.id, j.scan_id, j.retry_count, j.max_retries`);
    const row = rows[0];
    return row
      ? {
          id: row.id,
          scanId: row.scan_id,
          retryCount: row.retry_count,
          maxRetries: row.max_retries,
        }
      : null;
  }
}
