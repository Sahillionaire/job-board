import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/supabase";
import { EARLY, NOT_TITLE } from "@/lib/early";
import { ago, likePattern } from "@/lib/format";
import { ui } from "./ui";

const SIZE = 50;
type Row = { id: number; title: string; location: string; posted_at: string | null; first_seen_at: string; companies: { name: string } };

export default async function Jobs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const db = await requireOwner();
  const raw = await searchParams;
  const one = (k: string) => (typeof raw[k] === "string" ? raw[k].trim() : "");
  const q = one("q"), place = one("place"), company = one("company");
  const page = Math.max(1, Math.trunc(Number(one("page"))) || 1);

  let query = db.from("jobs")
    .select("id, title, location, posted_at, first_seen_at, companies!inner(name)", { count: "exact" })
    .is("closed_at", null)
    .or(EARLY)
    .not("title", "imatch", NOT_TITLE);
  if (q) query = query.ilike("title", likePattern(q));
  if (place) query = query.ilike("location", likePattern(place));
  if (/^\d+$/.test(company)) query = query.eq("company_id", Number(company));
  const [{ data, count, error }, { data: companies }] = await Promise.all([
    query.order("posted_at", { ascending: false, nullsFirst: false }).order("id", { ascending: false })
      .range((page - 1) * SIZE, page * SIZE - 1).overrideTypes<Row[], { merge: false }>(),
    db.from("companies").select("id, name, last_checked_at").order("name"),
  ]);
  const link = (p: number) => `/?${new URLSearchParams({ q, place, company, page: String(p) })}`;
  // Asking for a page past the end is an error in the database, so go back to the first page.
  if (error && page > 1) redirect(link(1));
  if (error) throw new Error(error.message);
  const jobs = data;
  const checked = companies?.map((c) => c.last_checked_at as string | null).filter((at) => !!at).sort().at(-1);

  return (
    <>
      <h1 className={ui.title}>{count ?? 0} {count === 1 ? "internship or grad role" : "internships and grad roles"}</h1>
      <p className={ui.quiet}>{checked ? `Last checked ${new Date(checked).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" })}` : "Not checked yet"}</p>
      <form className={ui.row}>
        <input className={`${ui.input} flex-[2_1_180px]`} name="q" defaultValue={q} placeholder="Job title" aria-label="Job title" />
        <input className={`${ui.input} flex-[1_1_120px]`} name="place" defaultValue={place} placeholder="City" aria-label="City" />
        <select className={`${ui.input} max-w-52 flex-[1_1_120px]`} name="company" defaultValue={company} aria-label="Company">
          <option value="">All companies</option>
          {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className={ui.primary}>Search</button>
      </form>
      {jobs.length === 0 && <p>No jobs match. Try a broader search, or <Link href="/companies" className={ui.link}>add a company</Link>.</p>}
      <ul className={ui.list}>
        {jobs.map((j) => {
          const posted = ago(j.posted_at ?? j.first_seen_at);
          return (
            <li key={j.id} className={ui.item}>
              <div>
                <Link href={`/jobs/${j.id}`} className="font-semibold hover:underline">{j.title}</Link>
                {posted.days < 2 && <span className="ml-2 text-xs font-bold text-accent">New</span>}
                <div className={ui.quiet}>{j.companies.name} · {j.location || "Location not given"}</div>
              </div>
              <span className={`${ui.quiet} shrink-0`}>{posted.text}</span>
            </li>
          );
        })}
      </ul>
      <div className="flex justify-between">
        {page > 1 ? <Link href={link(page - 1)} className={ui.link}>Newer</Link> : <span />}
        {page * SIZE < (count ?? 0) && <Link href={link(page + 1)} className={ui.link}>Older</Link>}
      </div>
    </>
  );
}
