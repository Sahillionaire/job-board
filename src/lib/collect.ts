import { createHash } from "node:crypto";
import type { Ats, Job } from "./ats/types";

export type Company = { id: number; name: string; ats: Ats; token: string; empty_streak: number };
export type KnownJob = { external_id: string; content_hash: string; closed_at: string | null };
export type JobRow = {
  external_id: string; title: string; location: string; department: string | null;
  url: string; description: string; posted_at: string | null; content_hash: string;
};

export interface Store {
  knownJobs(companyId: number): KnownJob[];
  /** Saves everything from one successful check, or nothing. */
  save(companyId: number, rows: JobRow[], goneIds: string[], now: string, total: number): void;
  fail(companyId: number, error: string, now: string, emptyStreak: number): void;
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
    const known = new Map(store.knownJobs(c.id).map((k) => [k.external_id, k]));
    const openIds = [...known.values()].filter((k) => !k.closed_at).map((k) => k.external_id);

    // A board that suddenly lists nothing is often a glitch. Wait for a second empty check.
    if (all.length === 0 && openIds.length > 0 && c.empty_streak < 1) {
      const error = "The board listed no jobs today. Jobs stay open until a second empty check.";
      store.fail(c.id, error, now, c.empty_streak + 1);
      return { ...result, open: openIds.length, error };
    }

    const rows = jobs.map((j): JobRow => {
      const content_hash = hashJob(j);
      const old = known.get(j.externalId);
      if (!old) result.added++;
      else if (old.content_hash !== content_hash) result.changed++;
      return {
        external_id: j.externalId, title: j.title, location: j.location, department: j.department,
        url: j.url, description: j.description, posted_at: j.postedAt, content_hash,
      };
    });
    const live = new Set(jobs.map((j) => j.externalId));
    const gone = openIds.filter((id) => !live.has(id));
    store.save(c.id, rows, gone, now, all.length);
    result.closed = gone.length;
    result.open = jobs.length;
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
    store.fail(c.id, result.error, now, c.empty_streak);
  }
  return result;
}
