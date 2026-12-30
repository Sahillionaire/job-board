import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { ago } from "@/lib/format";
import { AddCompany } from "./add";
import { removeCompany, setActive } from "./actions";

type Row = { id: number; name: string; active: number; last_checked_at: string | null; last_error: string | null; total_jobs: number | null };

export default async function Companies() {
  await connection();
  const data = getDb().prepare("select id, name, active, last_checked_at, last_error, total_jobs from companies order by name collate nocase").all() as Row[];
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
