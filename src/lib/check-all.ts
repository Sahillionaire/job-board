import type { DatabaseSync } from "node:sqlite";
import { fetchBoard } from "./ats/fetch";
import { collectCompany, type Result } from "./collect";
import { activeCompanies, sqliteStore } from "./store";

const shared = globalThis as unknown as { jobBoardCheck?: Promise<Result[]> };
export const isChecking = () => !!shared.jobBoardCheck;

/** Checks every active company. A second call while one is running joins it. */
export function checkAll(db: DatabaseSync): Promise<Result[]> {
  return (shared.jobBoardCheck ??= run(db).finally(() => { shared.jobBoardCheck = undefined; }));
}

async function run(db: DatabaseSync): Promise<Result[]> {
  const queue = activeCompanies(db);
  const store = sqliteStore(db);
  const results: Result[] = [];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) results.push(await collectCompany(store, c, fetchBoard));
  }));
  return results;
}

export function lastChecked(db: DatabaseSync): string | null {
  return (db.prepare("select max(last_checked_at) as at from companies").get() as { at: string | null }).at;
}

export const isStale = (at: string | null, now = Date.now()) => !at || now - Date.parse(at) > 20 * 3_600_000;
