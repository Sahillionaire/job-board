// Which jobs count as an internship or a grad role. These are Postgres patterns (\y is a word edge),
// so the database does the filtering and page counts stay right.
const LEVEL = "interns?|internships?|undergraduates?|graduates?|grads?|cadets?|cadetships?|trainees?|traineeships?|apprentices?|vacation(er|ers| program| student)|early careers?|(work|industry|student) placements?|working student";

/** The title says so. */
export const TITLE = `\\y(${LEVEL})\\y`;

/** People who run these programs, such as "Graduate Recruiter" or "Internship Program Manager". */
export const NOT_TITLE = `\\y(${LEVEL}|campus)\\y.*\\y(recruiter|talent acquisition|talent partner|program(me)?s? (manager|lead|coordinator|specialist|partner))\\y`;

/** The title doesn't say so, but the ad does: "our 2027 Associate Consultant Graduate program". */
export const DESCRIPTION = "\\y20\\d\\d\\y[^.\\n]{0,60}\\y(graduate|internship|intern) program|\\yfor a recent graduate\\y";

const quote = (s: string) => `"${s.replace(/[\\"]/g, "\\$&")}"`;

/** For PostgREST's `or`. Combine with .not("title", "imatch", NOT_TITLE). */
export const EARLY = `title.imatch.${quote(TITLE)},description.imatch.${quote(DESCRIPTION)}`;
