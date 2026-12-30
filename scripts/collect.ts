// Daily check: reads every active company's job feed and updates the database.
import { createClient } from "@supabase/supabase-js";
import seed from "../data/companies.json";
import { fetchBoard } from "../src/lib/ats/fetch";
import { collectCompany, type Company, type Result } from "../src/lib/collect";
import { supabaseStore } from "../src/lib/store";

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Load the starting list once. After that the list is managed in the app.
  const { count, error: countError } = await db.from("companies").select("id", { count: "exact", head: true });
  if (countError) throw new Error(countError.message);
  if (count === 0) {
    const { error } = await db.from("companies").insert(seed);
    if (error) throw new Error(error.message);
  }

  const { data, error } = await db.from("companies").select("id, name, ats, token, empty_streak").eq("active", true).order("id");
  if (error) throw new Error(error.message);
  const queue = [...(data as Company[])];
  const total = queue.length;
  const store = supabaseStore(db);
  const results: Result[] = [];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const r = await collectCompany(store, c, fetchBoard);
        results.push(r);
        console.log(`${r.company}: ${r.open} open, ${r.added} new, ${r.changed} changed, ${r.closed} closed${r.error ? ` (${r.error})` : ""}`);
      }
    }),
  );
  const failed = results.filter((r) => r.error).length;
  console.log(`${total - failed} of ${total} companies checked, ${failed} with a problem`);
  // One broken board should not hide the rest, but a mostly failed run should be noticed.
  if (failed > total / 4) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
