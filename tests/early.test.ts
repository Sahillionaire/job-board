import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import { DESCRIPTION, NOT_TITLE, TITLE } from "../src/lib/early";

it("keeps internships and grad roles, and nothing else", async () => {
  const pg = new PGlite();
  const early = async (title: string, description = "") => {
    const { rows } = await pg.query<{ ok: boolean }>(
      "select ($1 ~* $3 or $2 ~* $4) and not $1 ~* $5 as ok", [title, description, TITLE, DESCRIPTION, NOT_TITLE]);
    return rows[0].ok;
  };
  for (const title of ["Deep Learning Research Intern - 2027 - Sydney", "Graduate Software Engineer", "Software Engineer, New Grad",
    "2027 Internships", "Talent Acquisition Intern", "Operations Associate (Graduates Welcome)"]) {
    expect(await early(title), title).toBe(true);
  }
  for (const title of ["Internal Audit Manager", "International Tax Lead", "Senior Software Engineer", "Graduate Recruiter",
    "Early Careers Program Manager", "Associate Director"]) {
    expect(await early(title), title).toBe(false);
  }
  expect(await early("Associate Consultant", "Applications for our 2027 Associate Consultant Graduate program are now open")).toBe(true);
  expect(await early("Junior Planner", "This would be a great fit for a recent graduate who is starting out")).toBe(true);
  expect(await early("Growth Manager", "We support early-career professionals. Internships are a plus.")).toBe(false);
});
