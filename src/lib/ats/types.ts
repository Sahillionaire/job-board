export const ATS_NAMES = ["greenhouse", "lever", "lever-eu", "ashby"] as const;
export type Ats = (typeof ATS_NAMES)[number];

export type Job = {
  externalId: string;
  title: string;
  /** Every location the job lists, joined with "; ". */
  location: string;
  department: string | null;
  url: string;
  /** Plain text, never HTML. */
  description: string;
  postedAt: string | null;
  inAustralia: boolean;
};

/** The board does not exist, as opposed to a network or server failure. */
export class BoardNotFound extends Error {}
