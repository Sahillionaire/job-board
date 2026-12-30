import type { SupabaseClient } from "@supabase/supabase-js";
import type { KnownJob, Store } from "./collect";

const PAGE = 500;

export function supabaseStore(db: SupabaseClient): Store {
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(`Database: ${error.message}`);
  };
  return {
    async knownJobs(companyId) {
      const out: KnownJob[] = [];
      for (let from = 0; ; from += PAGE) {
        const res = await db.from("jobs").select("external_id, content_hash, closed_at")
          .eq("company_id", companyId).order("id").range(from, from + PAGE - 1);
        check(res);
        out.push(...((res.data ?? []) as KnownJob[]));
        if ((res.data?.length ?? 0) < PAGE) return out;
      }
    },
    async upsertJobs(rows) {
      for (let i = 0; i < rows.length; i += 100) {
        check(await db.from("jobs").upsert(rows.slice(i, i + 100), { onConflict: "company_id,external_id" }));
      }
    },
    async closeJobs(companyId, ids, at) {
      for (let i = 0; i < ids.length; i += 50) {
        check(await db.from("jobs").update({ closed_at: at }).eq("company_id", companyId).in("external_id", ids.slice(i, i + 50)));
      }
    },
    async updateCompany(id, patch) {
      check(await db.from("companies").update(patch).eq("id", id));
    },
  };
}
