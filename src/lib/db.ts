import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import seed from "../../data/companies.json";

const SCHEMA = `
create table if not exists companies (
  id integer primary key autoincrement,
  name text not null,
  ats text not null check (ats in ('greenhouse', 'lever', 'lever-eu', 'ashby')),
  token text not null,
  active integer not null default 1,
  last_checked_at text,
  last_ok_at text,
  last_error text,
  total_jobs integer,
  empty_streak integer not null default 0,
  unique (ats, token)
);
create table if not exists jobs (
  id integer primary key autoincrement,
  company_id integer not null references companies (id) on delete cascade,
  external_id text not null,
  title text not null,
  location text not null,
  department text,
  url text not null check (url like 'https://%'),
  description text not null,
  posted_at text,
  content_hash text not null,
  first_seen_at text not null,
  last_seen_at text not null,
  changed_at text,
  closed_at text,
  unique (company_id, external_id)
);
create index if not exists jobs_open on jobs (posted_at desc) where closed_at is null;
`;

export function openDb(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("pragma journal_mode = wal; pragma busy_timeout = 5000; pragma foreign_keys = on;");
  if (!db.prepare("select 1 from sqlite_master where name = 'companies'").get()) {
    db.exec("begin immediate");
    db.exec(SCHEMA);
    // The starting list loads once. After that the list is managed in the app.
    const add = db.prepare("insert or ignore into companies (name, ats, token) values (?, ?, ?)");
    for (const c of seed) add.run(c.name, c.ats, c.token);
    db.exec("commit");
  }
  return db;
}

const shared = globalThis as unknown as { jobBoardDb?: DatabaseSync };

/** One connection per process. The file stays on this computer and out of git. */
export function getDb(): DatabaseSync {
  return (shared.jobBoardDb ??= openDb(resolve(process.env.JOB_BOARD_DB ?? "local/jobs.db")));
}
