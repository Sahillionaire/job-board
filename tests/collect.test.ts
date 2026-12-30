import type { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import type { Job } from "../src/lib/ats/types";
import { isStale } from "../src/lib/check-all";
import { collectCompany } from "../src/lib/collect";
import { openDb } from "../src/lib/db";
import { activeCompanies, sqliteStore } from "../src/lib/store";

let db: DatabaseSync;
const job = (id: string, over: Partial<Job> = {}): Job => ({ externalId: id, title: `Job ${id}`, location: "Sydney", department: null, url: `https://x.test/${id}`, description: "d", postedAt: null, inAustralia: true, ...over });
const run = (jobs: Job[] | Error) => collectCompany(sqliteStore(db), activeCompanies(db)[0], async () => { if (jobs instanceof Error) throw jobs; return jobs; });
const open = () => db.prepare("select external_id from jobs where closed_at is null order by 1").all().map((r) => r.external_id);

beforeEach(() => { db = openDb(":memory:"); });

describe("collectCompany", () => {
  it("adds, changes, closes and reopens jobs, and skips jobs overseas", async () => {
    expect(await run([job("1"), job("2"), job("3", { inAustralia: false })])).toMatchObject({ added: 2, open: 2 });
    expect(db.prepare("select count(*) as n from jobs where changed_at is not null").get()?.n).toBe(0);
    expect(await run([job("1", { title: "Renamed" })])).toMatchObject({ added: 0, changed: 1, closed: 1 });
    expect(db.prepare("select title from jobs where changed_at is not null").get()?.title).toBe("Renamed");
    expect(open()).toEqual(["1"]);
    expect(await run([job("1", { title: "Renamed" }), job("2")])).toMatchObject({ added: 0, changed: 0, closed: 0 });
    expect(open()).toEqual(["1", "2"]);
  });
  it("keeps jobs open when the feed fails, and saves all of a check or none", async () => {
    await run([job("1")]);
    expect(await run(new Error("HTTP 500"))).toMatchObject({ error: "HTTP 500" });
    expect((await run([job("2"), job("3", { url: "http://bad" })])).error).toMatch("constraint");
    expect(open()).toEqual(["1"]);
  });
  it("closes jobs only after two empty checks", async () => {
    await run([job("1")]);
    expect((await run([])).error).toMatch("second empty check");
    expect(open()).toEqual(["1"]);
    await run([]);
    expect(open()).toEqual([]);
  });
});

it("loads the starting list, and removing a company removes its jobs", async () => {
  expect(activeCompanies(db)).toHaveLength(50);
  await run([job("1")]);
  db.exec("delete from companies where id = 1");
  expect(open()).toEqual([]);
});

it("knows when a check is due", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  expect(isStale(null, now)).toBe(true);
  expect(isStale("2026-12-30T01:00:00Z", now)).toBe(false);
  expect(isStale("2026-12-29T12:00:00Z", now)).toBe(true);
});
