import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function getClient() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Server Components cannot write cookies; src/proxy.ts refreshes them.
        }
      },
    },
  });
}

/** Every page and action calls this. The database's row rules are the second lock. */
export async function requireOwner() {
  const db = await getClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: allowed } = await db.rpc("is_allowed_user");
  if (!allowed) redirect("/login?denied=1");
  return db;
}
