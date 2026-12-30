import { afterEach, describe, expect, it, vi } from "vitest";
import { boardApiUrl, fetchBoard, parseBoard } from "../src/lib/ats/fetch";
import { findBoards, isPrivateIp, nameGuesses } from "../src/lib/ats/detect";
import { isAustralia } from "../src/lib/ats/location";
import { htmlToText } from "../src/lib/ats/text";
import { likePattern } from "../src/lib/format";

afterEach(() => vi.unstubAllGlobals());

describe("parseBoard", () => {
  it("reads Greenhouse, including escaped HTML", () => {
    const [j] = parseBoard("greenhouse", { jobs: [{ id: 7, title: "Engineer", location: { name: "Sydney, Australia" }, absolute_url: "https://x.test/7", content: "&lt;p&gt;R&amp;amp;D&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Go&lt;/li&gt;&lt;/ul&gt;", updated_at: "2026-12-01T00:00:00-05:00", departments: [{ name: "Eng" }] }] });
    expect(j).toMatchObject({ externalId: "7", inAustralia: true, department: "Eng", postedAt: "2026-12-01T05:00:00.000Z" });
    expect(j.description).toBe("R&D\n\n• Go");
  });
  it("does not count a foreign Greenhouse job because of an Australian office", () => {
    const [j] = parseBoard("greenhouse", { jobs: [{ id: 1, title: "A", location: { name: "London" }, offices: [{ name: "Sydney" }], absolute_url: "https://x.test/1" }] });
    expect(j.inAustralia).toBe(false);
  });
  it("upgrades http links", () => {
    const [j] = parseBoard("greenhouse", { jobs: [{ id: 1, title: " A ", location: { name: "Sydney" }, absolute_url: "http://x.test/1" }] });
    expect(j).toMatchObject({ title: "A", url: "https://x.test/1" });
  });
  it("reads Lever, keeping requirement lists", () => {
    const [j] = parseBoard("lever", [{ id: "a", text: "Dev", hostedUrl: "https://x.test/a", country: "AU", createdAt: 1764547200000, categories: { location: "Remote", allLocations: ["Remote", "Hobart"] }, descriptionPlain: "Hi", lists: [{ text: "Needs", content: "<li>Rust</li>" }] }]);
    expect(j).toMatchObject({ location: "Remote; Hobart", inAustralia: true, description: "Hi\n\nNeeds\n• Rust" });
  });
  it("reads Ashby secondary locations", () => {
    const [j] = parseBoard("ashby", { jobs: [{ id: "u", title: "PM", location: "London", secondaryLocations: [{ location: "Remote", address: { postalAddress: { addressCountry: "Australia" } } }], jobUrl: "https://x.test/u", descriptionPlain: "Text" }] });
    expect(j).toMatchObject({ location: "London; Remote", inAustralia: true });
  });
  it("throws on an unexpected shape instead of reporting no jobs", () => {
    expect(() => parseBoard("lever", { ok: false })).toThrow("unexpected format");
    expect(() => parseBoard("ashby", { jobs: [{ id: "1", title: "X" }] })).toThrow("missing");
  });
});

describe("fetchBoard", () => {
  it("retries a server error, then succeeds", async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(Response.json({ jobs: [] }));
    vi.stubGlobal("fetch", f);
    expect(await fetchBoard("ashby", "x", 1)).toEqual([]);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("rejects a token that would change the address", () => {
    expect(() => boardApiUrl("lever", "../x")).toThrow();
    expect(() => boardApiUrl("lever", "a/b")).toThrow();
  });
});

describe("findBoards", () => {
  it.each([
    ["https://boards.greenhouse.io/acme/jobs/1", "greenhouse", "acme"],
    ["https://job-boards.anz.greenhouse.io/acme/jobs/2", "greenhouse", "acme"],
    ["https://job-boards.greenhouse.io/acme", "greenhouse", "acme"],
    ['<script src="https://boards.greenhouse.io/embed/job_board/js?for=acme"></script>', "greenhouse", "acme"],
    ["https://jobs.lever.co/acme/123", "lever", "acme"],
    ["https://jobs.eu.lever.co/acme", "lever-eu", "acme"],
    ["https://jobs.ashbyhq.com/acme-co?x=1", "ashby", "acme-co"],
  ])("%s", (text, ats, token) => expect(findBoards(text)).toEqual([{ ats, token }]));
  it("finds nothing on an unrelated page", () => expect(findBoards("https://acme.com/careers")).toEqual([]));
});

it("judges locations", () => {
  for (const l of ["Sydney", "Melbourne, VIC", "Remote - Australia", "AU", "Perth, Western Australia", "Remote, ANZ"]) expect(isAustralia([l]), l).toBe(true);
  for (const l of ["Perth, Scotland", "Melbourne, Florida", "Sydney, Nova Scotia", "Newcastle, UK", "Vienna, Austria", "Remote", null]) expect(isAustralia([l]), String(l)).toBe(false);
  expect(isAustralia(["London, UK", "Sydney"])).toBe(true);
});

it("handles small helpers", () => {
  expect(nameGuesses("Culture Amp")).toEqual(["cultureamp", "culture-amp"]);
  expect(likePattern("50%_a")).toBe("%50\\%\\_a%");
  expect(htmlToText("<script>x</script>a<br>b")).toBe("a\nb");
  for (const ip of ["127.0.0.1", "10.1.1.1", "169.254.169.254", "::1", "::ffff:127.0.0.1", "fd00::1"]) expect(isPrivateIp(ip), ip).toBe(true);
  expect(isPrivateIp("1.1.1.1")).toBe(false);
});
