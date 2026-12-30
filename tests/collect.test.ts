import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import type { Job } from "../src/lib/ats/types";
import { collectCompany, type Company, type Store } from "../src/lib/collect";

// Runs the real migration in Postgres, with stand-ins for what Supabase provides.
let pg: PGlite;
const store: Store = {
  knownJobs: async (id) => (await pg.query("select external_id, content_hash, closed_at from jobs where company_id=$1", [id])).rows as never,
  upsertJobs: async (rows) => {
    for (const r of rows) {
      const cols = Object.keys(r);
      await pg.query(
        `insert into jobs (${cols}) values (${cols.map((_, i) => `$${i + 1}`)}) on conflict (company_id, external_id) do update set ${cols.map((c) => `${c}=excluded.${c}`)}`,
        Object.values(r),
      );
    }
  },
  closeJobs: async (id, ids, at) => void (await pg.query("update jobs set closed_at=$3 where company_id=$1 and external_id = any($2)", [id, ids, at])),
  updateCompany: async (id, patch) => {
    const cols = Object.keys(patch);
    await pg.query(`update companies set ${cols.map((c, i) => `${c}=$${i + 2}`)} where id=$1`, [id, ...Object.values(patch)]);
  },
};
const job = (id: string, over: Partial<Job> = {}): Job => ({ externalId: id, title: `Job ${id}`, location: "Sydney", department: null, url: `https://x.test/${id}`, description: "d", postedAt: null, inAustralia: true, ...over });
const company = async () => (await pg.query("select id, name, ats, token, empty_streak from companies")).rows[0] as Company;
const run = async (jobs: Job[] | Error) => collectCompany(store, await company(), async () => { if (jobs instanceof Error) throw jobs; return jobs; });
const open = async () => ((await pg.query("select external_id from jobs where closed_at is null order by 1")).rows as { external_id: string }[]).map((r) => r.external_id);

beforeEach(async () => {
  pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;`);
  await pg.exec(readFileSync("supabase/migrations/0001_init.sql", "utf8"));
  await pg.exec("insert into companies (name, ats, token) values ('Acme', 'ashby', 'acme')");
}, 30_000);

describe("collectCompany", () => {
  it("adds, changes, closes and reopens jobs, and skips jobs overseas", async () => {
    expect(await run([job("1"), job("2"), job("3", { inAustralia: false })])).toMatchObject({ added: 2, open: 2 });
    expect(await run([job("1", { title: "Renamed" })])).toMatchObject({ added: 0, changed: 1, closed: 1 });
    expect(await open()).toEqual(["1"]);
    expect(await run([job("1", { title: "Renamed" }), job("2")])).toMatchObject({ added: 0, changed: 0, closed: 0 });
    expect(await open()).toEqual(["1", "2"]);
  });
  it("keeps jobs open when the feed fails", async () => {
    await run([job("1")]);
    expect(await run(new Error("HTTP 500"))).toMatchObject({ error: "HTTP 500" });
    expect(await open()).toEqual(["1"]);
  });
  it("closes jobs only after two empty checks", async () => {
    await run([job("1")]);
    expect((await run([])).error).toMatch("second empty check");
    expect(await open()).toEqual(["1"]);
    await run([]);
    expect(await open()).toEqual([]);
  });
});

describe("row rules", () => {
  const as = async (role: string, email: string | null) => {
    await pg.exec(`set role ${role}`);
    await pg.query("select set_config('request.jwt.claims', $1, false)", [email ? JSON.stringify({ email }) : ""]);
    try { return (await pg.query("select * from companies")).rows.length; } finally { await pg.exec("reset role"); }
  };
  it("shows data only to the allowed email", async () => {
    await pg.exec("insert into allowed_users values ('Me@example.com')");
    expect(await as("authenticated", "me@example.com")).toBe(1);
    expect(await as("authenticated", "other@example.com")).toBe(0);
    await expect(as("anon", null)).rejects.toThrow("permission denied");
  });
});
