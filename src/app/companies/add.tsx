"use client";
import { useActionState } from "react";
import { addCompany, findCompany, type AddState, type FindState } from "./actions";
import { ui } from "../ui";

const SYSTEM = { greenhouse: "Greenhouse", lever: "Lever", "lever-eu": "Lever (EU)", ashby: "Ashby" };

function Option({ c, name }: { c: FindState["candidates"][number]; name: string }) {
  const [state, action, busy] = useActionState<AddState, FormData>(addCompany, {});
  return (
    <li className={`${ui.item} flex-wrap`}>
      <div>
        <strong>{c.token}</strong> on {SYSTEM[c.ats]}
        <div className={ui.quiet}>{c.australian} of {c.total} jobs in Australia{c.sample.length > 0 && `, such as ${c.sample.join("; ")}`}</div>
        {state.message && <div className={state.done ? ui.quiet : ui.bad} role="status">{state.message}</div>}
      </div>
      {!state.done && (
        <form action={action} className="flex flex-wrap gap-2">
          <input type="hidden" name="ats" value={c.ats} />
          <input type="hidden" name="token" value={c.token} />
          <input className={ui.input} name="name" defaultValue={name || c.token} aria-label="Company name" required />
          <button className={ui.primary} disabled={busy}>{busy ? "Adding…" : "Add"}</button>
        </form>
      )}
    </li>
  );
}

export function AddCompany() {
  const [state, action, busy] = useActionState<FindState, FormData>(findCompany, { name: "", candidates: [] });
  return (
    <section>
      <form action={action} className={ui.row}>
        <input className={`${ui.input} flex-[1_1_220px]`} name="q" placeholder="Company name or careers link" aria-label="Company name or careers link" required />
        <button className={ui.primary} disabled={busy}>{busy ? "Looking…" : "Find jobs"}</button>
      </form>
      {state.message && <p className={ui.bad} role="status">{state.message}</p>}
      {state.candidates.length > 0 && (
        <>
          <p>Check that the jobs look right, then add the company.</p>
          <ul className={ui.list}>{state.candidates.map((c) => <Option key={`${c.ats}:${c.token}`} c={c} name={state.name} />)}</ul>
        </>
      )}
    </section>
  );
}
