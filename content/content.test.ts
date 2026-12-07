import { readFileSync, realpathSync, statSync } from "node:fs";
import { sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { base } from "./fixtures/base";
import * as content from "./index";

const {
  contactLinks,
  contactSignOff,
  education,
  pageDescriptions,
  profile,
  projects,
  referees,
  roles,
  sectors,
  skillGroups,
  slug,
  url,
  yearMonth,
} = content;

const ownRepos = `${profile.github}/`;

function literally(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\/]/g, String.raw`\$&`);
}

const ownLink = new RegExp(`(?:${literally(ownRepos)}|${literally(profile.linkedin)})[\\w\\-./~%?=&#]*`, "g");

function withoutOwnLinks(text: string): string {
  return text.replaceAll(ownLink, " ");
}

const datePart = String.raw`(?:19|20)\d{2}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?`;
const dateRun = new RegExp(String.raw`^${datePart}(?:\s*\p{Pd}\s*${datePart})?$`, "u");
const dayFirstDate = /^(?:0[1-9]|[12]\d|3[01])([/.-])(?:0[1-9]|1[0-2])\1(?:19|20)\d{2}$/;

function digitRuns(text: string): string[] {
  return [...text.matchAll(/\+?\d(?:[ ()./+_\p{Pd}]{0,3}\d)*/gu)].map((match) => match[0]);
}

function looksLikePhone(text: string): boolean {
  return digitRuns(withoutOwnLinks(text)).some(
    (run) => run.replaceAll(/\D/g, "").length >= 8 && !dateRun.test(run) && !dayFirstDate.test(run),
  );
}

function holdsOtherAddress(text: string): boolean {
  return [...text.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].some((match) => match[0] !== profile.email);
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type Problem = { readonly field: string; readonly why: string };
type Check = (field: string, value: unknown) => Problem[];
type Rule = (item: Readonly<Record<string, unknown>>) => Problem[];

function sayWhen(wrong: boolean, field: string, why: string): Problem[] {
  return wrong ? [{ field, why }] : [];
}

const holdsNoContactDetail: Check = (field, value) =>
  typeof value !== "string"
    ? []
    : [
        ...sayWhen(looksLikePhone(value), field, "holds a phone number"),
        ...sayWhen(holdsOtherAddress(value), field, "holds an email address"),
      ];

const isFilledText: Check = (field, value) =>
  typeof value !== "string" || value.trim() === ""
    ? [{ field, why: "must be a non-empty string" }]
    : holdsNoContactDetail(field, value);

const isWholeNumber: Check = (field, value) =>
  sayWhen(
    typeof value !== "number" || !Number.isInteger(value) || value <= 0,
    field,
    "must be a whole number above zero",
  );

const isOwnRepoUrl: Check = (field, value) => [
  ...isFilledText(field, value),
  ...sayWhen(typeof value === "string" && !value.startsWith(ownRepos), field, `must be a URL under ${ownRepos}`),
];

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

function sentenceCount(text: string): number {
  return Array.from(sentences.segment(text)).filter(({ segment }) => segment.trim() !== "").length;
}

const isShortDescription: Check = (field, value) => {
  const problems = isFilledText(field, value);
  if (typeof value !== "string" || problems.length > 0) return problems;
  const count = sentenceCount(value);
  return sayWhen(count < 2 || count > 3, field, `must be 2 or 3 sentences, not ${count}`);
};

const isOneSentence: Check = (field, value) => {
  const problems = isFilledText(field, value);
  if (typeof value !== "string" || problems.length > 0) return problems;
  const count = sentenceCount(value);
  return sayWhen(count !== 1, field, `must be one sentence, not ${count}`);
};

const isSector: Check = (field, value) =>
  sayWhen(!sectors.some((sector) => sector === value), field, `must be one of ${sectors.join(", ")}`);

function sizeWhy(least: number, most: number): string {
  if (!Number.isFinite(most)) return `must hold at least ${least} items`;
  return least === most ? `must hold ${least} items` : `must hold ${least} to ${most} items`;
}

function isListOf(least: number, most: number, each: Check): Check {
  return (field, value) => {
    if (!Array.isArray(value)) return [{ field, why: "must be a list" }];
    return [
      ...sayWhen(value.length < least || value.length > most, field, sizeWhy(least, most)),
      ...value.flatMap((item, index) => each(`${field}[${index}]`, item)),
    ];
  };
}

function hasParts(parts: Readonly<Record<string, Check>>, missing: string): Check {
  return (field, value) => {
    if (!isRecord(value)) return [{ field, why: missing }];
    return Object.entries(parts).flatMap(([part, check]) => check(`${field}.${part}`, value[part]));
  };
}

const isFact = hasParts(
  { value: isWholeNumber, label: isFilledText, source: isOwnRepoUrl },
  "must hold value, label and source",
);

const isTeam = hasParts({ size: isWholeNumber, role: isFilledText }, "must hold size and role");

const visibilities = ["public", "private"];

const isVisibility: Check = (field, value) =>
  sayWhen(!visibilities.some((visibility) => visibility === value), field, `must be ${visibilities.join(" or ")}`);

const isRepo = hasParts({ url: isOwnRepoUrl, visibility: isVisibility }, "must hold url and visibility");

const screenshotFields = { src: isFilledText, width: isWholeNumber, height: isWholeNumber, alt: isFilledText };
const isScreenshot = hasParts(screenshotFields, "must hold src, width, height and alt");

function rule(field: string, check: Check): Rule {
  return (item) => check(field, item[field]);
}

const rules: readonly Rule[] = [
  rule("slug", isFilledText),
  rule("title", isFilledText),
  rule("category", isFilledText),
  rule("year", isWholeNumber),
  rule("team", isTeam),
  rule("image", isScreenshot),
  rule("sector", isSector),
  rule("problem", isOneSentence),
  rule("purpose", isShortDescription),
  rule("built", isListOf(3, 4, isFilledText)),
  rule("facts", isListOf(2, 3, isFact)),
  rule("stack", isListOf(1, Number.POSITIVE_INFINITY, isFilledText)),
  rule("repo", isRepo),
];

function checkProject(value: unknown): string[] {
  const project = isRecord(value) ? value : {};
  const name = typeof project.slug === "string" && project.slug.trim() !== "" ? project.slug : "unnamed project";
  return rules.flatMap((check) => check(project)).map(({ field, why }) => `${name}: ${field}: ${why}`);
}

const publicDirectory = new URL("../public/", import.meta.url);
const projectsDirectory = realpathSync.native(new URL("projects/", publicDirectory)) + sep;

function projectFile(src: string): string | undefined {
  if (!src.startsWith("/projects/")) return undefined;
  try {
    const path = realpathSync.native(new URL(`.${src}`, publicDirectory));
    if (path.startsWith(projectsDirectory) && statSync(path).isFile()) return path;
  } catch {
    return undefined;
  }
  return undefined;
}

function webpDimensions(path: string): { width: number; height: number } | undefined {
  const bytes = readFileSync(path);
  if (bytes.length < 20 || bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.toString("latin1", 8, 12) !== "WEBP") {
    return undefined;
  }
  const chunk = bytes.subarray(20, 20 + bytes.readUInt32LE(16));
  switch (bytes.toString("latin1", 12, 16)) {
    case "VP8 ":
      if (chunk.length < 10 || chunk.readUIntBE(3, 3) !== 0x9d012a) return undefined;
      return { width: chunk.readUInt16LE(6) & 0x3fff, height: chunk.readUInt16LE(8) & 0x3fff };
    case "VP8L": {
      if (chunk.length < 5 || chunk[0] !== 0x2f) return undefined;
      const packed = chunk.readUInt32LE(1);
      return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
    }
    case "VP8X":
      if (chunk.length < 10) return undefined;
      return { width: chunk.readUIntLE(4, 3) + 1, height: chunk.readUIntLE(7, 3) + 1 };
    default:
      return undefined;
  }
}

function checkImageFile(field: string, image: Pick<content.Project["image"], "src" | "width" | "height">): Problem[] {
  const file = projectFile(image.src);
  const size = file === undefined ? undefined : webpDimensions(file);
  if (!size) return [{ field: `${field}.src`, why: `${image.src} must be a WebP file under public/projects/` }];
  return [
    ...sayWhen(image.width !== size.width, `${field}.width`, `the WebP is ${size.width} pixels wide`),
    ...sayWhen(image.height !== size.height, `${field}.height`, `the WebP is ${size.height} pixels high`),
  ];
}

function checkScreenshots({ image }: Pick<content.Project, "image">): Problem[] {
  const compact = content.compactImage(image.src);
  return [
    ...checkImageFile("image", image),
    ...checkImageFile("image.compact", {
      src: compact.src,
      width: compact.width,
      height: Math.round((image.height * compact.width) / image.width),
    }),
  ];
}

const lead = projects[0];
const good: Readonly<Record<string, unknown>> = { ...lead };

function changed(changes: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  return { ...good, ...changes };
}

function without(...fields: readonly string[]): Readonly<Record<string, unknown>> {
  return Object.fromEntries(Object.entries(good).filter(([field]) => !fields.includes(field)));
}

const noSource = [{ value: lead.facts[0].value, label: lead.facts[0].label }, lead.facts[1]];
const otherHost = [{ ...lead.facts[0], source: "https://example.org/proof" }, lead.facts[1]];
const plantedNumber = Array.from({ length: 10 }, (_item, index) => String(index)).join(" ");
const plantedAddress = ["fixture", "example.org"].join("@");

describe("the content check", () => {
  test.each(projects)("passes $slug", (project) => {
    expect(checkProject(project)).toEqual([]);
    expect(checkScreenshots(project)).toEqual([]);
  });

  test.each([
    { gap: "category and team", project: without("category", "team"), fields: ["category", "team"] },
    { gap: "title", project: without("title"), fields: ["title"] },
    { gap: "purpose", project: without("purpose"), fields: ["purpose"] },
    { gap: "sector", project: without("sector"), fields: ["sector"] },
    { gap: "a sector off the list", project: changed({ sector: "Retail" }), fields: ["sector"] },
    { gap: "problem", project: without("problem"), fields: ["problem"] },
    { gap: "an empty problem", project: changed({ problem: " " }), fields: ["problem"] },
    { gap: "a two-sentence problem", project: changed({ problem: "It is slow. It is costly." }), fields: ["problem"] },
    { gap: "what I built", project: without("built"), fields: ["built"] },
    { gap: "two or three numbers", project: changed({ facts: [lead.facts[0]] }), fields: ["facts"] },
    { gap: "stack", project: without("stack"), fields: ["stack"] },
    { gap: "links", project: without("repo"), fields: ["repo"] },
    {
      gap: "a repo with no visibility",
      project: changed({ repo: { url: lead.repo.url } }),
      fields: ["repo.visibility"],
    },
    {
      gap: "a visibility off the list",
      project: changed({ repo: { ...lead.repo, visibility: "internal" } }),
      fields: ["repo.visibility"],
    },
    {
      gap: "a repo outside the configured GitHub account",
      project: changed({ repo: { ...lead.repo, url: "https://example.org/code" } }),
      fields: ["repo.url"],
    },
    { gap: "a number with no source", project: changed({ facts: noSource }), fields: ["facts[0].source"] },
    { gap: "a one-sentence description", project: changed({ purpose: "It helps." }), fields: ["purpose"] },
    {
      gap: "a four-sentence description",
      project: changed({ purpose: "It helps. It works. It ships. It lasts." }),
      fields: ["purpose"],
    },
    {
      gap: "a source outside the configured GitHub account",
      project: changed({ facts: otherHost }),
      fields: ["facts[0].source"],
    },
    { gap: "a phone number", project: changed({ purpose: `Reach us on ${plantedNumber}.` }), fields: ["purpose"] },
    {
      gap: "an email address",
      project: changed({ built: [`Ask ${plantedAddress}.`, ...lead.built.slice(1)] }),
      fields: ["built[0]"],
    },
  ])("fails on $gap, naming the field", ({ project, fields }) => {
    const problems = checkProject(project);
    expect(problems).not.toEqual([]);
    for (const problem of problems) expect(problem.startsWith(`${lead.slug}: `)).toBe(true);
    for (const field of fields) expect(problems.some((problem) => problem.includes(`: ${field}: `))).toBe(true);
  });
});

describe("project screenshots", () => {
  test("accepts the fixture's screenshot", () => {
    expect(checkScreenshots(base)).toEqual([]);
  });

  test.each<{ gap: string; image: content.Project["image"]; fields: string[] }>([
    {
      gap: "dimensions that disagree with the WebP",
      image: { ...base.image, width: 1, height: 1 },
      fields: ["image.width", "image.height", "image.compact.height"],
    },
    {
      gap: "a missing screenshot",
      image: { ...base.image, src: "/projects/missing-fixture.webp" },
      fields: ["image.src", "image.compact.src"],
    },
    {
      gap: "a screenshot outside public/projects",
      image: { ...base.image, src: "/og.png" },
      fields: ["image.src", "image.compact.src"],
    },
  ])("rejects $gap", ({ image, fields }) => {
    expect(checkScreenshots({ image }).map(({ field }) => field)).toEqual(fields);
  });
});

const fixtures = ["base.ts", "missing-fields.ts", "missing-nested-fields.ts", "wrong-counts.ts"];
const fixturePaths = fixtures.map((fixture) => fileURLToPath(new URL(`fixtures/${fixture}`, import.meta.url)));
const fixtureProgram = ts.createProgram(fixturePaths, {
  strict: true,
  noUncheckedIndexedAccess: true,
  noEmit: true,
  target: ts.ScriptTarget.ES2023,
  lib: ["lib.es2024.d.ts", "lib.dom.d.ts"],
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  skipLibCheck: true,
  types: [],
});
const fixtureDiagnostics = ts.getPreEmitDiagnostics(fixtureProgram);

function failingDeclarations(fixture: string): string[] {
  const path = fixturePaths[fixtures.indexOf(fixture)] ?? "";
  const wanted = fixtureProgram.getSourceFile(path)?.fileName;
  const lines = readFileSync(path, "utf8").split("\n");
  const names = new Set<string>();
  for (const diagnostic of fixtureDiagnostics) {
    if (diagnostic.file === undefined || diagnostic.start === undefined) continue;
    if (diagnostic.file.fileName !== wanted) continue;
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    names.add(/export const (\w+)/.exec(lines[line] ?? "")?.[1] ?? `line ${line + 1}`);
  }
  return [...names].sort();
}

describe("the malformed fixtures", () => {
  test("the base project they are built from type-checks", () => {
    expect(failingDeclarations("base.ts")).toEqual([]);
  });

  test.each([
    {
      fixture: "missing-fields.ts",
      expected: [
        "missingBuilt",
        "missingCategory",
        "missingFacts",
        "missingImage",
        "missingProblem",
        "missingPurpose",
        "missingRepo",
        "missingSector",
        "missingSlug",
        "missingStack",
        "missingTeam",
        "missingTitle",
        "missingYear",
      ],
    },
    {
      fixture: "missing-nested-fields.ts",
      expected: [
        "missingFactLabel",
        "missingFactSource",
        "missingFactValue",
        "missingImageAlt",
        "missingImageHeight",
        "missingImageSrc",
        "missingImageWidth",
        "missingRepoUrl",
        "missingRepoVisibility",
        "missingTeamRole",
        "missingTeamSize",
      ],
    },
    { fixture: "wrong-counts.ts", expected: ["builtFive", "builtTwo", "factsFour", "factsOne", "stackEmpty"] },
  ])("every case in $fixture fails type-checking", ({ fixture, expected }) => {
    expect(failingDeclarations(fixture)).toEqual([...expected].sort());
  });
});

const { intro, ...profileFields } = profile;

describe("profile", () => {
  test.each(Object.entries(pageDescriptions))("the %s page description is not empty", (_page, description) => {
    expect(description.trim()).not.toBe("");
  });

  test.each(Object.entries(profileFields))("%s is not empty", (_field, value) => {
    expect(value.trim()).not.toBe("");
  });

  test.each(Object.entries(profileFields))("%s holds no phone number and no other address", (_field, value) => {
    expect(looksLikePhone(value)).toBe(false);
    expect(holdsOtherAddress(value)).toBe(false);
  });
});

describe("Contact content", () => {
  test("the sign-off is not empty", () => {
    expect(contactSignOff.trim()).not.toBe("");
  });

  test.each(Object.entries(contactLinks))("the %s link label is not empty", (_link, { name }) => {
    expect(name.trim()).not.toBe("");
  });
});

const filledList = isListOf(1, Number.POSITIVE_INFINITY, isFilledText);
const optionalText: Check = (field, value) => (value === undefined ? [] : isFilledText(field, value));
const optionalList: Check = (field, value) => (value === undefined ? [] : filledList(field, value));

const roleRules: readonly Rule[] = [
  rule("title", isFilledText),
  rule("org", isFilledText),
  rule("unit", optionalText),
  rule("start", isFilledText),
  rule("end", isFilledText),
  rule("summary", isFilledText),
  rule("bullets", filledList),
];

const skillRules: readonly Rule[] = [rule("name", isFilledText), rule("items", filledList)];

const educationRules: readonly Rule[] = [
  rule("institution", isFilledText),
  rule("degree", isFilledText),
  rule("majors", optionalList),
  rule("start", isFilledText),
  rule("end", optionalText),
  rule("expected", optionalText),
  rule("honours", filledList),
];

const refereeRules: readonly Rule[] = [
  rule("name", isFilledText),
  rule("role", isFilledText),
  rule("org", isFilledText),
];

const hasPublicContactOnly: Check = (field, value) => {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => hasPublicContactOnly(`${field}[${index}]`, item));
  }
  if (isRecord(value)) {
    return Object.entries(value).flatMap(([key, item]) => hasPublicContactOnly(`${field}.${key}`, item));
  }
  return holdsNoContactDetail(field, value);
};

function expectFields(name: string, item: Readonly<Record<string, unknown>>, checks: readonly Rule[]): void {
  expect(checks.flatMap((check) => check(item)).map(({ field, why }) => `${name}: ${field}: ${why}`)).toEqual([]);
}

function expectNewestFirst<T extends { readonly start: string }>(items: readonly T[], nameOf: (item: T) => string) {
  for (const [index, item] of items.entries()) {
    const previous = items[index - 1];
    if (previous)
      expect(
        item.start < previous.start,
        `${nameOf(item)}: start must follow ${nameOf(previous)} in newest-first order`,
      ).toBe(true);
  }
}

describe("About content", () => {
  test("profile intro holds non-empty paragraphs without contact details", () => {
    expectFields("profile", { intro }, [rule("intro", filledList)]);
  });

  test.each(roles)("checks fields for $title", (role) => {
    expectFields(role.title, role, roleRules);
  });

  test.each(skillGroups)("checks fields for $name", (group) => {
    expectFields(group.name, group, skillRules);
  });

  test.each(education)("checks fields for $degree", (degree) => {
    expectFields(degree.degree, degree, educationRules);
  });

  test("records QUT as a graduated degree", () => {
    const qut = education.find(({ institution }) => institution === "Queensland University of Technology");
    expect(qut).toMatchObject({ showGraduation: true, end: expect.any(String) });
    expect(qut?.expected).toBeUndefined();
  });

  test("keeps roles and degrees newest first by start month", () => {
    expectNewestFirst(roles, (role) => role.title);
    expectNewestFirst(education, (degree) => degree.degree);
  });

  test("includes the résumé's four role titles, six skill groups and two degrees", () => {
    expect(roles.map(({ title }) => title).sort()).toEqual([
      "Human Resources Coordinator",
      "Onsite Manager",
      "Project Manager, Full-stack Developer and AI Engineer",
      "Restaurant Team Member",
    ]);
    expect(skillGroups.map(({ name }) => name).sort()).toEqual([
      "AI and machine learning",
      "Analysis and delivery",
      "Data and databases",
      "Professional skills",
      "Programming",
      "Web development",
    ]);
    expect(education.map(({ degree }) => degree).sort()).toEqual([
      "Bachelor of Business Management",
      "Bachelor of Information Technology",
    ]);
  });
});

describe("public résumé content", () => {
  test("keeps every referee to a name, role and organisation", () => {
    expect(referees).toHaveLength(2);
    for (const referee of referees) {
      expect(Object.keys(referee).sort()).toEqual(["name", "org", "role"]);
      expectFields(referee.name, referee, refereeRules);
    }
  });

  test("all content holds only public contact details", () => {
    expect(hasPublicContactOnly("content", content)).toEqual([]);
  });
});

describe("dates in the content check", () => {
  test.each([
    "February 2024 - Present",
    "February 2024 – November 2026",
    "2024 – 2026",
    ["2024-02", "2026-11"].join(" – "),
    "2026-11-30",
    "30/11/2026",
    yearMonth("2024-02"),
  ])("allows %s", (value) => {
    expect(holdsNoContactDetail("start", value)).toEqual([]);
  });

  test("still rejects a phone number after a date range", () => {
    expect(holdsNoContactDetail("summary", `February 2024 - Present. Call ${plantedNumber}.`)).toEqual([
      { field: "summary", why: "holds a phone number" },
    ]);
  });
});

describe("yearMonth", () => {
  test("keeps a calendar month as written", () => {
    expect(yearMonth("2026-03")).toBe("2026-03");
  });

  test.each(["", "0000-01", "2026-3", "2026-00", "2026-13", "2026-03-01", " 2026-03", "2026-03\n"])(
    "rejects %j",
    (value) => {
      expect(() => yearMonth(value)).toThrow("Not a year and month");
    },
  );
});

describe("slug", () => {
  test("keeps a hyphen-joined lowercase name", () => {
    expect(slug("smart-cookie")).toBe("smart-cookie");
  });

  test.each(["", "   ", "Capstone", "smart cookie", "-capstone", "capstone-", "smart--cookie", "capstone_two"])(
    "rejects %j",
    (value) => {
      expect(() => slug(value)).toThrow("Not a slug");
    },
  );
});

describe("url", () => {
  test("keeps an https URL as it is", () => {
    expect(url("https://github.com/example")).toBe("https://github.com/example");
  });

  test.each([
    "http://github.com/example",
    "ftp://example.org/file",
    "javascript:void(0)",
    "mailto:someone",
    "//github.com/example",
    "/resume.pdf",
    "github.com/example",
    "",
    "https:/github.com/example",
    "https:github.com/example",
    String.raw`https:\\github.com\\example`,
    "https://",
  ])("rejects %j", (value) => {
    expect(() => url(value)).toThrow("Not an https URL");
  });
});
