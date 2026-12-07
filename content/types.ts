declare const urlBrand: unique symbol;

/** An absolute https URL. Make one only with `url()`, which checks it. */
export type Url = string & { readonly [urlBrand]: true };

function isHttps(value: string): value is Url {
  return value.startsWith("https://") && URL.canParse(value) && new URL(value).hostname !== "";
}

/**
 * Checks that `value` starts with exactly `https://`, parses, and names a host, then brands it; anything else throws.
 * `new URL()` repairs `https:/host` and `https:host`, which a page would resolve to its own host, so the prefix is
 * checked as written.
 */
export function url(value: string): Url {
  if (!isHttps(value)) throw new Error(`Not an https URL: ${value}`);
  return value;
}

declare const slugBrand: unique symbol;

/** A project's address-safe name. Make one only with `slug()`, which checks it. */
export type Slug = string & { readonly [slugBrand]: true };

function isSlug(value: string): value is Slug {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

/** Checks that `value` is lowercase letters and digits in hyphen-joined groups, then brands it; anything else throws. */
export function slug(value: string): Slug {
  if (!isSlug(value)) throw new Error(`Not a slug: ${value}`);
  return value;
}

declare const yearMonthBrand: unique symbol;

/** A four-digit year and two-digit month, made with `yearMonth()`. */
export type YearMonth = string & { readonly [yearMonthBrand]: true };

function isYearMonth(value: string): value is YearMonth {
  return /^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(value);
}

/** Checks and returns a calendar month in YYYY-MM form. */
export function yearMonth(value: string): YearMonth {
  if (!isYearMonth(value)) throw new Error(`Not a year and month: ${value}`);
  return value;
}

/** A number the site shows, with the words that explain it and the page in its own repo that proves it. */
export type Fact = {
  readonly value: number;
  readonly label: string;
  readonly source: Url;
};

type Screenshot = { readonly src: string; readonly width: number; readonly height: number; readonly alt: string };

/**
 * A project's GitHub repository. The card links a public one, and links each number to its source in it. It names a
 * private one without a link and shows the numbers without links, so making the repository public on the card is a
 * change of `visibility` alone.
 */
export type Repo = { readonly url: Url; readonly visibility: "public" | "private" };

/**
 * A project as its card shows it: the standing line, a two or three sentence description that leads with the
 * business problem, the value and how it works, then the owner's contributions, the numbers with their sources, the
 * stack and the repository the card opens.
 */
/** The sectors a project can serve: the pillar sectors of the Australian economy, and technology. */
export const sectors = [
  "Government and public services",
  "Health care",
  "Education",
  "Banking and finance",
  "Mining and resources",
  "Housing and construction",
  "Agriculture",
  "Energy",
  "Tourism and hospitality",
  "Technology",
] as const;

export type Sector = (typeof sectors)[number];

export type Project = {
  readonly slug: Slug;
  readonly title: string;
  readonly category: string;
  readonly year: number;
  readonly team: { readonly size: number; readonly role: string };
  readonly image: Screenshot;
  readonly sector: Sector;
  /** One sentence naming the business problem and who has it. */
  readonly problem: string;
  readonly purpose: string;
  readonly built: readonly [string, string, string] | readonly [string, string, string, string];
  readonly facts: readonly [Fact, Fact] | readonly [Fact, Fact, Fact];
  readonly stack: readonly [string, ...string[]];
  readonly repo: Repo;
};

/** The public profile and contact links. */
export type Profile = {
  readonly name: string;
  readonly claim: string;
  /** Two short sentences under the claim in the side panel: the degree and the tools. */
  readonly summary: string;
  readonly location: string;
  readonly availability: string;
  readonly email: string;
  readonly github: Url;
  readonly linkedin: Url;
  readonly intro: readonly [string, ...string[]];
};

/** One role, with a site summary and résumé bullets. */
export type Role = {
  readonly start: YearMonth;
  readonly end: YearMonth | "present";
  readonly title: string;
  readonly org: string;
  readonly unit?: string;
  readonly summary: string;
  readonly bullets: readonly [string, ...string[]];
};

/** A named group of skills from the résumé. */
export type SkillGroup = {
  readonly name: string;
  readonly items: readonly [string, ...string[]];
};

/** A degree with either a completion month or an expected graduation month. */
export type Education = {
  readonly institution: string;
  readonly degree: string;
  readonly majors?: readonly [string, ...string[]];
  readonly start: YearMonth;
  readonly gpa: { readonly value: number; readonly scale: number };
  readonly honours: readonly [string, ...string[]];
} & (
  | { readonly end: YearMonth; readonly showGraduation?: true; readonly expected?: never }
  | { readonly expected: YearMonth; readonly end?: never; readonly showGraduation?: never }
);

/** A referee's public attribution. */
export type Referee = {
  readonly name: string;
  readonly role: string;
  readonly org: string;
};
