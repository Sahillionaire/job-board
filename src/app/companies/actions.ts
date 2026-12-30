"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { checkAll } from "@/lib/check-all";
import { detect, type Candidate } from "@/lib/ats/detect";
import { fetchBoard } from "@/lib/ats/fetch";
import { ATS_NAMES, type Ats } from "@/lib/ats/types";
import { collectCompany, type Company } from "@/lib/collect";
import { COMPANY_COLUMNS, sqliteStore } from "@/lib/store";

export type FindState = { name: string; candidates: Candidate[]; message?: string };

export async function findCompany(_: FindState, form: FormData): Promise<FindState> {
  const input = String(form.get("q") ?? "").trim().slice(0, 500);
  const isLink = /^https?:\/\//i.test(input);
  const name = isLink ? "" : input;
  if (!input) return { name, candidates: [], message: "Type a company name or paste its careers link." };
  try {
    const candidates = await detect(input);
    if (candidates.length) return { name, candidates };
    return {
      name, candidates,
      message: isLink
        ? "This careers page doesn't use Greenhouse, Lever or Ashby in a way I can read. It can't be checked yet."
        : "No Greenhouse, Lever or Ashby board has that name. Try pasting the link to its careers page.",
    };
  } catch (e) {
    return { name, candidates: [], message: e instanceof Error ? e.message : "That didn't work. Try again." };
  }
}

export type AddState = { message?: string; done?: boolean };

export async function addCompany(_: AddState, form: FormData): Promise<AddState> {
  const db = getDb();
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  const ats = String(form.get("ats")) as Ats;
  const token = String(form.get("token") ?? "");
  if (!name) return { message: "Give the company a name." };
  if (!ATS_NAMES.includes(ats)) return { message: "Unknown hiring system." };
  let jobs;
  try {
    jobs = await fetchBoard(ats, token);
  } catch {
    return { message: "Its job feed could not be read just now. Try again." };
  }
  const company = db.prepare(`insert into companies (name, ats, token) values (?, ?, ?) on conflict do nothing returning ${COMPANY_COLUMNS}`)
    .get(name, ats, token) as Company | undefined;
  if (!company) return { message: "That company is already on your list." };
  const result = await collectCompany(sqliteStore(db), company, async () => jobs);
  revalidatePath("/companies");
  return { done: true, message: result.error ? "Added, but its jobs could not be saved yet." : `Added with ${result.open} jobs in Australia.` };
}

export async function setActive(form: FormData) {
  getDb().prepare("update companies set active = ? where id = ?").run(form.get("active") === "true" ? 1 : 0, Number(form.get("id")));
  revalidatePath("/companies");
}

export async function removeCompany(form: FormData) {
  getDb().prepare("delete from companies where id = ?").run(Number(form.get("id")));
  revalidatePath("/companies");
}

export async function checkNow() {
  await checkAll(getDb());
  revalidatePath("/", "layout");
}
