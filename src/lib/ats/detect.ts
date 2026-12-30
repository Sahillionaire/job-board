import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { fetchBoard } from "./fetch";
import { ATS_NAMES, BoardNotFound, type Ats } from "./types";

export type Board = { ats: Ats; token: string };
export type Candidate = Board & { total: number; australian: number; sample: string[] };

const T = "([A-Za-z0-9][A-Za-z0-9._-]*)";
const PATTERNS: [RegExp, Ats][] = [
  [new RegExp(`(?:job-)?boards(?:\\.[a-z]{2,4})?\\.greenhouse\\.io/embed/job_(?:board|app)(?:/js)?\\?(?:[^"'\\s]*?&(?:amp;)?)?for=${T}`, "gi"), "greenhouse"],
  [new RegExp(`boards-api\\.greenhouse\\.io/v1/boards/${T}`, "gi"), "greenhouse"],
  [new RegExp(`(?:job-)?boards(?:\\.[a-z]{2,4})?\\.greenhouse\\.io/(?!embed\\b)${T}`, "gi"), "greenhouse"],
  [new RegExp(`(?:jobs|api)\\.eu\\.lever\\.co/(?:v0/postings/)?${T}`, "gi"), "lever-eu"],
  [new RegExp(`(?:jobs|api)\\.lever\\.co/(?:v0/postings/)?${T}`, "gi"), "lever"],
  [new RegExp(`jobs\\.ashbyhq\\.com/${T}`, "gi"), "ashby"],
  [new RegExp(`api\\.ashbyhq\\.com/posting-api/job-board/${T}`, "gi"), "ashby"],
];

/** Finds every known job board mentioned in a link or a page's HTML. */
export function findBoards(text: string): Board[] {
  const found = new Map<string, Board>();
  for (const [re, ats] of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const token = m[1].replace(/[.]+$/, "");
      found.set(`${ats}:${token.toLowerCase()}`, { ats, token });
    }
  }
  return [...found.values()];
}

export function nameGuesses(name: string): string[] {
  const words = name.toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "").match(/[a-z0-9]+/g) ?? [];
  return [...new Set([words.join(""), words.join("-")])].filter(Boolean);
}

export function isPrivateIp(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/i, "");
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b < 128)
    );
  }
  return !/^[23]/.test(ip); // only global unicast IPv6
}

async function careersPage(start: string): Promise<string> {
  let url = new URL(start);
  for (let hop = 0; hop < 5; hop++) {
    if (url.protocol !== "https:") throw new Error("Use a link that starts with https://");
    const addresses = await lookup(url.hostname, { all: true });
    if (addresses.some((a) => isPrivateIp(a.address))) throw new Error("That link is not a public website");
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000), cache: "no-store" });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url);
      if (findBoards(url.href).length) return url.href;
      continue;
    }
    if (!res.ok) throw new Error(`The careers page answered with HTTP ${res.status}`);
    return (await res.text()).slice(0, 3_000_000);
  }
  throw new Error("The careers page redirects too many times");
}

/** Takes a company name or a careers link and returns boards that really exist. */
export async function detect(input: string): Promise<Candidate[]> {
  const text = input.trim();
  let boards: Board[];
  if (/^https?:\/\//i.test(text)) {
    boards = findBoards(text);
    if (!boards.length) boards = findBoards(await careersPage(text));
  } else {
    boards = nameGuesses(text).flatMap((token) => ATS_NAMES.map((ats) => ({ ats, token })));
  }
  const results = await Promise.all(
    boards.slice(0, 12).map(async (b): Promise<Candidate | Error | null> => {
      try {
        const jobs = await fetchBoard(b.ats, b.token, 0);
        const au = jobs.filter((j) => j.inAustralia);
        return { ...b, total: jobs.length, australian: au.length, sample: (au.length ? au : jobs).slice(0, 3).map((j) => j.title) };
      } catch (e) {
        return e instanceof BoardNotFound ? null : (e as Error);
      }
    }),
  );
  const ok = results.filter((r): r is Candidate => !!r && !(r instanceof Error));
  const failed = results.find((r) => r instanceof Error);
  if (!ok.length && failed) throw new Error("A job feed could not be reached. Try again in a minute.");
  return ok.sort((a, b) => b.australian - a.australian || b.total - a.total);
}
