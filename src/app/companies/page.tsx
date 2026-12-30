import { requireOwner } from "@/lib/supabase";
import { ago } from "@/lib/format";
import { AddCompany } from "./add";
import { removeCompany, setActive } from "./actions";
import { ui } from "../ui";

export default async function Companies() {
  const db = await requireOwner();
  const { data, error } = await db.from("companies").select("id, name, active, last_checked_at, last_error, total_jobs").order("name");
  if (error) throw new Error(error.message);
  return (
    <>
      <h1 className={ui.title}>Companies</h1>
      <AddCompany />
      <h2 className="mt-8 text-lg font-bold">{data.length} on your list</h2>
      <ul className={ui.list}>
        {data.map((c) => (
          <li key={c.id} className={ui.item}>
            <div>
              <strong>{c.name}</strong>
              <div className={ui.quiet}>
                {!c.active ? "Paused" : c.last_checked_at ? `Checked ${ago(c.last_checked_at).text.toLowerCase()}, ${c.total_jobs ?? 0} jobs worldwide` : "Not checked yet"}
              </div>
              {c.last_error && <div className={ui.bad}>{c.last_error}</div>}
            </div>
            <form className="flex shrink-0 flex-wrap justify-end gap-2">
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="active" value={String(!c.active)} />
              <button className={ui.button} formAction={setActive}>{c.active ? "Pause" : "Resume"}</button>
              {!c.active && <button className={ui.button} formAction={removeCompany}>Remove with its jobs</button>}
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
