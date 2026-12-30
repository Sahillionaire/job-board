import { createHash } from "node:crypto";
import type { Ats, Job } from "./ats/types";

export type Company = { id: number; name: string; ats: Ats; token: string; empty_streak: number };
export type KnownJob = { external_id: string; content_hash: string; closed_at: string | null };
export type JobRow = {
  company_id: number; external_id: string; title: string; location: string;
  department: string | null; url: string; description: string; posted_at: string | null;
  content_hash: string; last_seen_at: string; closed_at: null; changed_at?: string;
};

export interface Store {
  knownJobs(companyId: number): Promise<KnownJob[]>;
  upsertJobs(rows: JobRow[]): Promise<void>;
  closeJobs(companyId: number, externalIds: string[], at: string): Promise<void>;
  updateCompany(id: number, patch: Record<string, unknown>): Promise<void>;
}

export type Result = { company: string; added: number; changed: number; closed: number; open: number; error?: string };

export const hashJob = (j: Job) =>
  createHash("sha256").update(JSON.stringify([j.title, j.location, j.department, j.url, j.description])).digest("hex");

export async function collectCompany(
  store: Store, c: Company, fetchJobs: (ats: Ats, token: string) => Promise<Job[]>, now = new Date().toISOString(),
): Promise<Result> {
  const result: Result = { company: c.name, added: 0, changed: 0, closed: 0, open: 0 };
  try {
    const all = await fetchJobs(c.ats, c.token);
    const jobs = [...new Map(all.filter((j) => j.inAustralia).map((j) => [j.externalId, j])).values()];
    const known = new Map((await store.knownJobs(c.id)).map((k) => [k.external_id, k]));
    const openIds = [...known.values()].filter((k) => !k.closed_at).map((k) => k.external_id);

    // A board that suddenly lists nothing is often a glitch. Wait for a second empty check.
    if (all.length === 0 && openIds.length > 0 && c.empty_streak < 1) {
      const error = "The board listed no jobs today. Jobs stay open until a second empty check.";
      await store.updateCompany(c.id, { last_checked_at: now, last_error: error, empty_streak: c.empty_streak + 1 });
      return { ...result, open: openIds.length, error };
    }

    const rows = jobs.map((j) => {
      const hash = hashJob(j);
      const old = known.get(j.externalId);
      const changed = !!old && old.content_hash !== hash;
      if (!old) result.added++;
      if (changed) result.changed++;
      return {
        changed,
        row: {
          company_id: c.id, external_id: j.externalId, title: j.title, location: j.location,
          department: j.department, url: j.url, description: j.description, posted_at: j.postedAt,
          content_hash: hash, last_seen_at: now, closed_at: null,
        } satisfies JobRow,
      };
    });
    // Separate batches: a bulk upsert sends the same columns for every row.
    await store.upsertJobs(rows.filter((r) => !r.changed).map((r) => r.row));
    await store.upsertJobs(rows.filter((r) => r.changed).map((r) => ({ ...r.row, changed_at: now })));

    const live = new Set(jobs.map((j) => j.externalId));
    const gone = openIds.filter((id) => !live.has(id));
    await store.closeJobs(c.id, gone, now);
    result.closed = gone.length;
    result.open = jobs.length;
    await store.updateCompany(c.id, {
      last_checked_at: now, last_ok_at: now, last_error: null, total_jobs: all.length, empty_streak: 0,
    });
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
    await store.updateCompany(c.id, { last_checked_at: now, last_error: result.error.slice(0, 500) });
  }
  return result;
}
