import { htmlToText, decodeEntities } from "./text";
import { isAustralia } from "./location";
import { BoardNotFound, type Ats, type Job } from "./types";

const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

export function boardApiUrl(ats: Ats, token: string): string {
  if (!TOKEN.test(token)) throw new Error("That board name is not valid");
  switch (ats) {
    case "greenhouse":
      return `https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`;
    case "lever":
      return `https://api.lever.co/v0/postings/${token}?mode=json`;
    case "lever-eu":
      return `https://api.eu.lever.co/v0/postings/${token}?mode=json`;
    case "ashby":
      return `https://api.ashbyhq.com/posting-api/job-board/${token}?includeCompensation=true`;
  }
}

async function getJson(url: string, retries = 2): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let failure: string;
    try {
      const res = await fetch(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
      if (res.status === 404) throw new BoardNotFound("No job board with that name");
      if (res.ok) return await res.json();
      failure = `HTTP ${res.status}`;
      if (res.status !== 429 && res.status < 500) throw new Error(failure);
    } catch (e) {
      if (e instanceof BoardNotFound || attempt >= retries) throw e;
      failure = String(e);
    }
    if (attempt >= retries) throw new Error(failure);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

const uniq = (xs: (string | null | undefined)[]) =>
  [...new Set(xs.filter((x): x is string => !!x).map((x) => x.trim()))];

function iso(v: string | number | null | undefined): string | null {
  if (v == null) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/* eslint-disable @typescript-eslint/no-explicit-any -- third-party JSON, checked below */
export function parseBoard(ats: Ats, body: any): Job[] {
  const rows = ats.startsWith("lever") ? body : body?.jobs;
  // An unexpected shape must fail loudly: read as "no jobs" it would close every job.
  if (!Array.isArray(rows)) throw new Error("The job feed has an unexpected format");
  const jobs = rows.map((r: any): Job => {
    if (ats === "greenhouse") {
      const offices = (r.offices ?? []).flatMap((o: any) => [o.location, o.name]);
      const main = r.location?.name;
      return {
        externalId: String(r.id),
        title: r.title,
        location: main ?? uniq(offices).join("; "),
        department: r.departments?.[0]?.name ?? null,
        url: r.absolute_url,
        description: htmlToText(decodeEntities(r.content ?? "")),
        postedAt: iso(r.first_published ?? r.updated_at),
        // Offices are often a company-wide list, so use them only without a location.
        inAustralia: isAustralia(main ? main.split(/[;|]/) : offices),
      };
    }
    if (ats === "ashby") {
      const all = [r, ...(r.secondaryLocations ?? [])];
      const countries = all.map((l: any) => l.address?.postalAddress?.addressCountry);
      const names = uniq(all.map((l: any) => l.location));
      return {
        externalId: String(r.id),
        title: r.title,
        location: names.join("; "),
        department: r.department ?? r.team ?? null,
        url: r.jobUrl,
        description: r.descriptionPlain ?? htmlToText(r.descriptionHtml ?? ""),
        postedAt: iso(r.publishedAt),
        inAustralia: isAustralia([...names, ...countries]),
      };
    }
    const names = uniq([r.categories?.location, ...(r.categories?.allLocations ?? [])]);
    const lists = (r.lists ?? []).map((l: any) => `${l.text}\n${htmlToText(l.content ?? "")}`);
    return {
      externalId: String(r.id),
      title: r.text,
      location: names.join("; "),
      department: r.categories?.department ?? r.categories?.team ?? null,
      url: r.hostedUrl,
      description: [r.descriptionPlain, ...lists, r.additionalPlain].filter(Boolean).join("\n\n").trim(),
      postedAt: iso(r.createdAt),
      inAustralia: r.country === "AU" || isAustralia(names),
    };
  });
  for (const j of jobs) {
    // Some boards still publish http:// links to sites that redirect to https://.
    j.title = j.title?.trim();
    j.url = j.url?.replace(/^http:/, "https:");
    if (!j.externalId || !j.title || !j.url?.startsWith("https://")) {
      throw new Error("The job feed is missing a job's title or link");
    }
  }
  return jobs;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function fetchBoard(ats: Ats, token: string, retries?: number): Promise<Job[]> {
  return parseBoard(ats, await getJson(boardApiUrl(ats, token), retries));
}
