import { requireOwner } from "@/lib/supabase";
import { ago } from "@/lib/format";
import { AddCompany } from "./add";
import { removeCompany, setActive } from "./actions";

export default async function Companies() {
  const db = await requireOwner();
  const { data, error } = await db.from("companies").select("id, name, active, last_checked_at, last_error, total_jobs").order("name");
  if (error) throw new Error(error.message);
  return (
    <>
      <h1>Companies</h1>
      <AddCompany />
      <h2>{data.length} on your list</h2>
      <ul className="list">
        {data.map((c) => (
          <li key={c.id}>
            <div>
              <strong>{c.name}</strong>
              <div className="quiet">
                {!c.active ? "Paused" : c.last_checked_at ? `Checked ${ago(c.last_checked_at).text.toLowerCase()}, ${c.total_jobs ?? 0} jobs worldwide` : "Not checked yet"}
              </div>
              {c.last_error && <div className="bad">{c.last_error}</div>}
            </div>
            <form className="row">
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="active" value={String(!c.active)} />
              <button formAction={setActive}>{c.active ? "Pause" : "Resume"}</button>
              {!c.active && <button formAction={removeCompany}>Remove with its jobs</button>}
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
