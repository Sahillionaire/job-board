import type { DatabaseSync } from "node:sqlite";
import type { Company, KnownJob, Store } from "./collect";

export function sqliteStore(db: DatabaseSync): Store {
  const upsert = db.prepare(`
    insert into jobs (company_id, external_id, title, location, department, url, description, posted_at, content_hash, first_seen_at, last_seen_at)
    values (:company_id, :external_id, :title, :location, :department, :url, :description, :posted_at, :content_hash, :now, :now)
    on conflict (company_id, external_id) do update set
      title = excluded.title, location = excluded.location, department = excluded.department, url = excluded.url,
      description = excluded.description, posted_at = excluded.posted_at, last_seen_at = excluded.last_seen_at, closed_at = null,
      changed_at = case when content_hash <> excluded.content_hash then excluded.last_seen_at else changed_at end,
      content_hash = excluded.content_hash`);
  const close = db.prepare("update jobs set closed_at = ? where company_id = ? and external_id = ?");
  return {
    knownJobs: (companyId) =>
      db.prepare("select external_id, content_hash, closed_at from jobs where company_id = ?").all(companyId) as KnownJob[],
    save(companyId, rows, gone, now, total) {
      db.exec("begin immediate");
      try {
        for (const r of rows) upsert.run({ ...r, company_id: companyId, now });
        for (const id of gone) close.run(now, companyId, id);
        db.prepare("update companies set last_checked_at = ?, last_ok_at = ?, last_error = null, total_jobs = ?, empty_streak = 0 where id = ?")
          .run(now, now, total, companyId);
        db.exec("commit");
      } catch (e) {
        db.exec("rollback");
        throw e;
      }
    },
    fail(companyId, error, now, emptyStreak) {
      db.prepare("update companies set last_checked_at = ?, last_error = ?, empty_streak = ? where id = ?")
        .run(now, error.slice(0, 500), emptyStreak, companyId);
    },
  };
}

export const COMPANY_COLUMNS = "id, name, ats, token, empty_streak";
export const activeCompanies = (db: DatabaseSync) =>
  db.prepare(`select ${COMPANY_COLUMNS} from companies where active = 1 order by id`).all() as unknown as Company[];
