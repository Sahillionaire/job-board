import Link from "next/link";
import { getDb } from "@/lib/db";
import { isChecking, lastChecked } from "@/lib/check-all";
import { checkNow } from "./companies/actions";
import { ago, likePattern } from "@/lib/format";

const SIZE = 50;
type Row = { id: number; title: string; location: string; posted_at: string | null; first_seen_at: string; company: string };

export default async function Jobs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const db = getDb();
  const raw = await searchParams;
  const one = (k: string) => (typeof raw[k] === "string" ? raw[k].trim() : "");
  const q = one("q"), place = one("place"), company = one("company");
  const where = ["closed_at is null"];
  const args: (string | number)[] = [];
  if (q) { where.push("title like ? escape '\\'"); args.push(likePattern(q)); }
  if (place) { where.push("location like ? escape '\\'"); args.push(likePattern(place)); }
  if (/^\d+$/.test(company)) { where.push("company_id = ?"); args.push(Number(company)); }
  const from = `from jobs join companies on companies.id = company_id where ${where.join(" and ")}`;
  const { count } = db.prepare(`select count(*) as count ${from}`).get(...args) as { count: number };
  const pages = Math.max(1, Math.ceil(count / SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(one("page"))) || 1));
  const jobs = db.prepare(`
    select jobs.id, title, location, posted_at, first_seen_at, companies.name as company ${from}
    order by posted_at desc nulls last, jobs.id desc limit ${SIZE} offset ${(page - 1) * SIZE}`).all(...args) as Row[];
  const companies = db.prepare("select id, name from companies order by name collate nocase").all() as { id: number; name: string }[];
  const link = (p: number) => `/?${new URLSearchParams({ q, place, company, page: String(p) })}`;
  const checked = lastChecked(db);

  return (
    <>
      <h1>{count} open jobs</h1>
      <form action={checkNow} className="quiet">
        {isChecking() ? "Checking for new jobs now. Reload in a minute." : checked ? `Last checked ${new Date(checked).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}.` : "Not checked yet."}{" "}
        <button className="link">Check now</button>
      </form>
      <form className="row">
        <input name="q" defaultValue={q} placeholder="Job title" aria-label="Job title" />
        <input name="place" defaultValue={place} placeholder="City" aria-label="City" />
        <select name="company" defaultValue={company} aria-label="Company">
          <option value="">All companies</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="main">Search</button>
      </form>
      {jobs.length === 0 && <p>No jobs match. Try a broader search, or <Link href="/companies">add a company</Link>.</p>}
      <ul className="list">
        {jobs.map((j) => {
          const posted = ago(j.posted_at ?? j.first_seen_at);
          return (
            <li key={j.id}>
              <div>
                <Link href={`/jobs/${j.id}`}>{j.title}</Link>
                {posted.days < 2 && <span className="new">New</span>}
                <div className="quiet">{j.company} · {j.location || "Location not given"}</div>
              </div>
              <span className="quiet">{posted.text}</span>
            </li>
          );
        })}
      </ul>
      <div className="pages">
        {page > 1 ? <Link href={link(page - 1)}>Newer</Link> : <span />}
        {page < pages && <Link href={link(page + 1)}>Older</Link>}
      </div>
    </>
  );
}
