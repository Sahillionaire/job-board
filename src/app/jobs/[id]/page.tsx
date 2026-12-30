import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/supabase";
import { ui } from "../../ui";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await requireOwner();
  if (!/^\d+$/.test(id)) notFound();
  const { data: job } = await db.from("jobs")
    .select("title, location, department, url, description, closed_at, companies!inner(name)")
    .eq("id", id).maybeSingle()
    .overrideTypes<{ title: string; location: string; department: string | null; url: string; description: string; closed_at: string | null; companies: { name: string } }, { merge: false }>();
  if (!job) notFound();
  return (
    <article>
      <h1 className={ui.title}>{job.title}</h1>
      <p className={ui.quiet}>{[job.companies.name, job.location, job.department].filter(Boolean).join(" · ")}</p>
      {job.closed_at && <p className={ui.bad}>This job is no longer listed by the company.</p>}
      <p><a className={ui.link} href={job.url} target="_blank" rel="noopener noreferrer">Open on the company&apos;s site</a></p>
      <div className="mt-6 wrap-anywhere whitespace-pre-line">{job.description}</div>
    </article>
  );
}
