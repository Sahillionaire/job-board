import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";

type Row = { title: string; location: string; department: string | null; url: string; description: string; closed_at: string | null; company: string };

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const job = getDb().prepare(`
    select title, location, department, url, description, closed_at, companies.name as company
    from jobs join companies on companies.id = company_id where jobs.id = ?`).get(Number(id)) as Row | undefined;
  if (!job) notFound();
  return (
    <article>
      <h1>{job.title}</h1>
      <p className="quiet">{[job.company, job.location, job.department].filter(Boolean).join(" · ")}</p>
      {job.closed_at && <p className="bad">This job is no longer listed by the company.</p>}
      <p><a href={job.url} target="_blank" rel="noopener noreferrer">Open on the company&apos;s site</a></p>
      <div className="description">{job.description}</div>
    </article>
  );
}
