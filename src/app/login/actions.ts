"use server";
import { redirect } from "next/navigation";
import { getClient } from "@/lib/supabase";

export async function signIn(form: FormData) {
  const db = await getClient();
  const { error } = await db.auth.signInWithPassword({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  redirect(error ? "/login?failed=1" : "/");
}
