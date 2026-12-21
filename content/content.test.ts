import { readFileSync, realpathSync, statSync } from "node:fs";
import { sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { base } from "./fixtures/base";
import { extendedProjects } from "./fixtures/extended-projects";
import * as content from "./index";

const {
  contactButtons,
  contactClosing,
  contactLinks,
  education,
  introCredentialsCopy,
  privateRepositoryNote,
  movedCopy,
  notFoundCopy,
  profile,
  projects,
  referees,
  roles,
  sections,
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
    typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value) || value <= 0,
    field,
    "must be a whole number above zero",
  );

const isOwnRepoUrl: Check = (field, value) => [
  ...isFilledText(field, value),
  ...sayWhen(typeof value === "string" && !value.startsWith(ownRepos), field, `must be a URL under ${ownRepos}`),
];

const optionalUrl: Check = (field, value) => {
  if (value === undefined) return [];
  const problems = isFilledText(field, value);
  if (typeof value !== "string" || problems.length > 0) return problems;
  try {
    url(value);
    return [];
  } catch {
    return [{ field, why: "must be an HTTPS URL" }];
  }
};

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

const isShortLead: Check = (field, value) => {
  const problems = isFilledText(field, value);
  if (typeof value !== "string" || problems.length > 0) return problems;
  const count = sentenceCount(value);
  return sayWhen(count < 1 || count > 2, field, `must be one or two sentences, not ${count}`);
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

const optionalText: Check = (field, value) => (value === undefined ? [] : isFilledText(field, value));

const isFact = hasParts(
  { value: isWholeNumber, label: isFilledText, source: isOwnRepoUrl },
  "must hold value, label and source",
);

const isOutcome = hasParts(
  { value: isWholeNumber, label: isFilledText, coverLabel: optionalText, source: isOwnRepoUrl },
  "must hold value, label and source",
);

const isTeam = hasParts({ size: isWholeNumber, role: isFilledText }, "must hold size and role");

const visibilities = ["public", "private"];

const isVisibility: Check = (field, value) =>
  sayWhen(!visibilities.some((visibility) => visibility === value), field, `must be ${visibilities.join(" or ")}`);

const isRepo = hasParts({ url: isOwnRepoUrl, visibility: isVisibility }, "must hold url and visibility");

const screenshotFields = { src: isFilledText, width: isWholeNumber, height: isWholeNumber, alt: isFilledText };
const isScreenshot = hasParts(screenshotFields, "must hold src, width, height and alt");

const isStageGate = hasParts(
  { steps: isListOf(3, 3, isFilledText), retry: isFilledText },
  "must hold three steps and a retry line",
);
const optionalStageText: Check = (field, value) => (value === undefined ? [] : isFilledText(field, value));
const optionalStageGate: Check = (field, value) => (value === undefined ? [] : isStageGate(field, value));
const isStage = hasParts(
  {
    label: isFilledText,
    step: isFilledText,
    detail: optionalStageText,
    meta: optionalStageText,
    gate: optionalStageGate,
  },
  "must hold label and step",
);

function rule(field: string, check: Check): Rule {
  return (item) => check(field, item[field]);
}

const filledList = isListOf(1, Number.POSITIVE_INFINITY, isFilledText);
const optionalList: Check = (field, value) => (value === undefined ? [] : filledList(field, value));

const isOutcomeStep = hasParts({ value: isWholeNumber, label: isFilledText }, "must hold value and label");
const optionalOutcomeSequence: Check = (field, value) =>
  value === undefined ? [] : isListOf(1, Number.POSITIVE_INFINITY, isOutcomeStep)(field, value);

const rules: readonly Rule[] = [
  rule("slug", isFilledText),
  rule("title", isFilledText),
  rule("category", isFilledText),
  rule("year", isWholeNumber),
  rule("team", isTeam),
  rule("image", isScreenshot),
  rule("cardQuestion", isOneSentence),
  rule("figureCaption", isOneSentence),
  rule("sector", isSector),
  rule("problem", isOneSentence),
  rule("purpose", isShortDescription),
  rule("ownership", isFilledText),
  rule("resumeSummary", optionalText),
  rule("stages", isListOf(4, 4, isStage)),
  rule("built", isListOf(3, 4, isFilledText)),
  rule("facts", isListOf(2, 3, isFact)),
  rule("solved", isFilledText),
  rule("limitations", optionalList),
  rule("outcome", isOutcome),
  rule("outcomeSequence", optionalOutcomeSequence),
  rule("stack", isListOf(1, Number.POSITIVE_INFINITY, isFilledText)),
  rule("demoEmbedUrl", optionalUrl),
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

  test("passes the extended project-list fixture", () => {
    expect(extendedProjects).toHaveLength(projects.length + 1);
    for (const project of extendedProjects) {
      expect(checkProject(project)).toEqual([]);
      expect(checkScreenshots(project)).toEqual([]);
    }
    expect(checkProject({ ...base, limitations: ["Fixture limitation documented in source."] })).toEqual([]);
  });

  test("Breakout Bubble uses the privacy-enhanced embed address for its demonstration", () => {
    expect(projects.find(({ slug }) => slug === "breakout-bubble")?.demoEmbedUrl).toBe(
      "https://www.youtube-nocookie.com/embed/iVdESY991M0",
    );
  });

  test("populates documented limitations only on second-earth and capstone, with second-earth first and distinct single-sentence captions", () => {
    expect(projects[0].slug).toBe("second-earth");
    expect(projects[0].outcomeSequence).toEqual([
      { value: 6470, label: "Exoplanet records" },
      { value: 21, label: "Candidates" },
      { value: 5, label: "Ready to observe" },
    ]);
    expect(projects[1]?.slug).toBe("breakout-bubble");
    const withLimitations = projects.filter((project) => project.limitations !== undefined).map(({ slug }) => slug);
    expect(withLimitations).toEqual(["second-earth", "capstone"]);
    for (const slug of ["breakout-bubble", "foodievent", "smartcookie"]) {
      const project = projects.find((entry) => entry.slug === slug);
      expect(project?.limitations).toBeUndefined();
    }
    const captions = new Set<string>();
    for (const project of projects) {
      expect(isOneSentence("figureCaption", project.figureCaption)).toEqual([]);
      expect(new Set(project.stack).size).toBe(project.stack.length);
      expect(project.cardQuestion).toMatch(/\?$/u);
      expect(project.figureCaption).not.toBe(project.image.alt);
      expect(project.figureCaption).not.toBe(project.problem);
      expect(project.figureCaption).not.toBe(project.solved);
      expect(project.figureCaption).not.toBe(project.purpose);
      expect(project.figureCaption).not.toBe(project.ownership);
      expect(captions.has(project.figureCaption)).toBe(false);
      captions.add(project.figureCaption);
    }
  });

  test.each([
    { gap: "category and team", project: without("category", "team"), fields: ["category", "team"] },
    { gap: "title", project: without("title"), fields: ["title"] },
    { gap: "purpose", project: without("purpose"), fields: ["purpose"] },
    { gap: "ownership", project: without("ownership"), fields: ["ownership"] },
    { gap: "an empty ownership line", project: changed({ ownership: " " }), fields: ["ownership"] },
    { gap: "stages", project: without("stages"), fields: ["stages"] },
    { gap: "three stages", project: changed({ stages: lead.stages.slice(0, 3) }), fields: ["stages"] },
    { gap: "five stages", project: changed({ stages: [...lead.stages, lead.stages[0]] }), fields: ["stages"] },
    {
      gap: "a stage without a label",
      project: changed({ stages: [{ step: lead.stages[0].step }, ...lead.stages.slice(1)] }),
      fields: ["stages[0].label"],
    },
    {
      gap: "a stage without a step",
      project: changed({ stages: [{ label: lead.stages[0].label }, ...lead.stages.slice(1)] }),
      fields: ["stages[0].step"],
    },
    { gap: "sector", project: without("sector"), fields: ["sector"] },
    { gap: "a sector off the list", project: changed({ sector: "Retail" }), fields: ["sector"] },
    { gap: "problem", project: without("problem"), fields: ["problem"] },
    { gap: "an empty problem", project: changed({ problem: " " }), fields: ["problem"] },
    { gap: "a two-sentence problem", project: changed({ problem: "It is slow. It is costly." }), fields: ["problem"] },
    { gap: "what I built", project: without("built"), fields: ["built"] },
    { gap: "fewer than three built bullets", project: changed({ built: lead.built.slice(0, 2) }), fields: ["built"] },
    {
      gap: "more than four built bullets",
      project: changed({ built: [...lead.built, "A fifth contribution.", "A sixth contribution."].slice(0, 5) }),
      fields: ["built"],
    },
    { gap: "fewer than two numbers", project: changed({ facts: [lead.facts[0]] }), fields: ["facts"] },
    {
      gap: "more than three numbers",
      project: changed({ facts: [lead.facts[0], lead.facts[1], lead.facts[0], lead.facts[1]] }),
      fields: ["facts"],
    },
    { gap: "solved", project: without("solved"), fields: ["solved"] },
    { gap: "an empty solved summary", project: changed({ solved: " " }), fields: ["solved"] },
    { gap: "an empty limitations list", project: changed({ limitations: [] }), fields: ["limitations"] },
    {
      gap: "a blank limitation entry",
      project: changed({ limitations: [" "] }),
      fields: ["limitations[0]"],
    },
    { gap: "stack", project: without("stack"), fields: ["stack"] },
    { gap: "outcome", project: without("outcome"), fields: ["outcome"] },
    {
      gap: "an outcome with no source",
      project: changed({ outcome: { value: lead.outcome.value, label: lead.outcome.label } }),
      fields: ["outcome.source"],
    },
    {
      gap: "an outcome with non-positive value",
      project: changed({ outcome: { ...lead.outcome, value: 0 } }),
      fields: ["outcome.value"],
    },
    {
      gap: "an outcome with an empty label",
      project: changed({ outcome: { ...lead.outcome, label: " " } }),
      fields: ["outcome.label"],
    },
    {
      gap: "an outcome source outside the configured GitHub account",
      project: changed({ outcome: { ...lead.outcome, source: "https://example.org/proof" } }),
      fields: ["outcome.source"],
    },
    { gap: "an empty outcomeSequence", project: changed({ outcomeSequence: [] }), fields: ["outcomeSequence"] },
    {
      gap: "an outcomeSequence item with negative value",
      project: changed({ outcomeSequence: [{ value: -1, label: "Records" }] }),
      fields: ["outcomeSequence[0].value"],
    },
    {
      gap: "an outcomeSequence item with non-finite value",
      project: changed({ outcomeSequence: [{ value: Number.POSITIVE_INFINITY, label: "Records" }] }),
      fields: ["outcomeSequence[0].value"],
    },
    {
      gap: "an outcomeSequence item with an empty label",
      project: changed({ outcomeSequence: [{ value: 10, label: " " }] }),
      fields: ["outcomeSequence[0].label"],
    },
    {
      gap: "an outcomeSequence item missing value and label",
      project: changed({ outcomeSequence: [{}] }),
      fields: ["outcomeSequence[0].value", "outcomeSequence[0].label"],
    },
    { gap: "cardQuestion", project: without("cardQuestion"), fields: ["cardQuestion"] },
    { gap: "figureCaption", project: without("figureCaption"), fields: ["figureCaption"] },
    { gap: "an empty figureCaption", project: changed({ figureCaption: " " }), fields: ["figureCaption"] },
    {
      gap: "a two-sentence figureCaption",
      project: changed({ figureCaption: "First sentence. Second sentence." }),
      fields: ["figureCaption"],
    },
    { gap: "a relative embed URL", project: changed({ demoEmbedUrl: "/video" }), fields: ["demoEmbedUrl"] },
    { gap: "an embed URL without a host", project: changed({ demoEmbedUrl: "https://" }), fields: ["demoEmbedUrl"] },
    {
      gap: "an insecure embed URL",
      project: changed({ demoEmbedUrl: lead.repo.url.replace("https:", "http:") }),
      fields: ["demoEmbedUrl"],
    },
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

const fixtures = [
  "base.ts",
  "extended-projects.ts",
  "missing-fields.ts",
  "missing-nested-fields.ts",
  "wrong-counts.ts",
];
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
  test("the base project and extended fixture type-check", () => {
    expect(failingDeclarations("base.ts")).toEqual([]);
    expect(failingDeclarations("extended-projects.ts")).toEqual([]);
  });

  test.each([
    {
      fixture: "missing-fields.ts",
      expected: [
        "missingBuilt",
        "missingCardQuestion",
        "missingCategory",
        "missingFacts",
        "missingFigureCaption",
        "missingImage",
        "missingOutcome",
        "missingOwnership",
        "missingProblem",
        "missingPurpose",
        "missingRepo",
        "missingSector",
        "missingSlug",
        "missingSolved",
        "missingStack",
        "missingStages",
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
        "missingOutcomeLabel",
        "missingOutcomeSource",
        "missingOutcomeValue",
        "missingRepoUrl",
        "missingRepoVisibility",
        "missingStageLabel",
        "missingStageStep",
        "missingTeamRole",
        "missingTeamSize",
      ],
    },
    {
      fixture: "wrong-counts.ts",
      expected: [
        "builtFive",
        "builtTwo",
        "factsFour",
        "factsOne",
        "limitationsEmpty",
        "stackEmpty",
        "stagesFive",
        "stagesThree",
      ],
    },
  ])("every case in $fixture fails type-checking", ({ fixture, expected }) => {
    expect(failingDeclarations(fixture)).toEqual([...expected].sort());
  });
});

const { intro, ...profileFields } = profile;

describe("profile", () => {
  test.each([...Object.entries(notFoundCopy), ["moved page", movedCopy]])(
    "the %s text of the 404 and moved pages is not empty",
    (_field, text) => {
      expect(text.trim()).not.toBe("");
    },
  );

  test.each(Object.entries(profileFields))("%s is not empty", (_field, value) => {
    expect(value.trim()).not.toBe("");
  });

  test.each(Object.entries(profileFields))("%s holds no phone number and no other address", (_field, value) => {
    expect(looksLikePhone(value)).toBe(false);
    expect(holdsOtherAddress(value)).toBe(false);
  });

  const leadOf = (id: string): string => {
    const section = sections.find((entry) => entry.id === id);
    return section !== undefined && "lead" in section ? section.lead : "";
  };

  test("the openings connect the work, skills, career change and invitation without a fixed project count", () => {
    expect(leadOf("projects")).toContain("IT graduate from QUT");
    expect(leadOf("skills")).toContain("skill");
    expect(leadOf("background")).toContain("HR, hospitality and property management");
    expect(leadOf("contact")).toContain("graduate software development");
    for (const section of sections) {
      if ("accent" in section) {
        expect(section.accent).toMatch(/^\S+$/u);
        expect(section.lead.length).toBeLessThan(110);
      }
    }
  });

  test("the story lines use no dashes, no CV and no client names", () => {
    const lines = [...sections.map(({ id }) => leadOf(id))];
    for (const line of lines) {
      expect(line).not.toMatch(/[\u2013\u2014]|\bCV\b|Résumé|leverage|robust|seamless|passionate|cutting-edge/iu);
      expect(line).not.toMatch(/\bfor (?:NASA|Atlassian|QUT)\b|\bclients?\b/iu);
    }
  });

  test.each(sections.slice(1))(
    "section $id carries a label and an optional lead of one or two sentences with no contact details",
    (section) => {
      expect(isFilledText(`${section.id}.label`, section.label)).toEqual([]);
      const lead = "lead" in section && typeof section.lead === "string" ? section.lead : undefined;
      if (lead !== undefined) {
        expect(isShortLead(`${section.id}.lead`, lead)).toEqual([]);
        expect(looksLikePhone(lead)).toBe(false);
        expect(holdsOtherAddress(lead)).toBe(false);
      }
    },
  );

  test("the Intro credentials copy and private repository notes are valid and hold no contact details", () => {
    expect(Object.keys(introCredentialsCopy).sort()).toEqual(["degree", "stack"]);
    for (const [key, cell] of Object.entries(introCredentialsCopy)) {
      expect(isFilledText(`introCredentialsCopy.${key}.label`, cell.label)).toEqual([]);
      expect(isFilledText(`introCredentialsCopy.${key}.headline`, cell.headline)).toEqual([]);
      expect(isOneSentence(`introCredentialsCopy.${key}.detail`, cell.detail)).toEqual([]);
    }
    expect(`${introCredentialsCopy.degree.headline} ${introCredentialsCopy.degree.detail}`).toMatch(/\bQUT\b/);
    expect(introCredentialsCopy.stack.detail).toContain("Power BI");
    expect(projects.map(privateRepositoryNote).filter(Boolean)).toEqual(["Breakout Bubble’s repository is private."]);
    expect(
      privateRepositoryNote({ ...base, title: "Alpha", repo: { ...base.repo, visibility: "public" } }),
    ).toBeUndefined();
  });
});

describe("Contact content", () => {
  test("the closing copy and email href are filled and hold no unexpected contact details", () => {
    expect(isFilledText("contactClosing.prompt", contactClosing.prompt)).toEqual([]);
    expect(isFilledText("contactClosing.emailHref", contactClosing.emailHref)).toEqual([]);
    expect(contactClosing.emailHref.startsWith(`mailto:${profile.email}?subject=`)).toBe(true);
  });

  test("the four contact buttons appear in exact order with one-word labels and proper external flags", () => {
    expect(contactButtons.map(({ label }) => label)).toEqual(["Email", "LinkedIn", "GitHub", "Resume"]);
    expect(contactButtons.map(({ accessibleName }) => accessibleName)).toEqual([
      "Email",
      "LinkedIn (opens in a new tab)",
      "GitHub (opens in a new tab)",
      "Resume (PDF)",
    ]);
    expect(contactButtons.map(({ external }) => external)).toEqual([false, true, true, false]);
  });

  test.each(Object.entries(contactLinks))(
    "the %s link has label and accessibleName",
    (_link, { label, accessibleName }) => {
      expect(label.trim()).not.toBe("");
      expect(accessibleName.trim()).not.toBe("");
    },
  );
});

const roleRules: readonly Rule[] = [
  rule("symbol", isFilledText),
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
  rule("symbol", isFilledText),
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

  test("records QUT and UQ as the two graduated degrees shown on the page", () => {
    const qut = education.find(({ institution }) => institution === "Queensland University of Technology");
    expect(qut).toMatchObject({ showGraduation: true, showOnPage: true, end: expect.any(String) });
    expect(qut?.expected).toBeUndefined();
    expect(education.filter(({ showOnPage }) => showOnPage).map(({ institution }) => institution)).toEqual([
      "Queensland University of Technology",
      "The University of Queensland",
    ]);
  });

  test("keeps roles and degrees newest first by start month", () => {
    expectNewestFirst(roles, (role) => role.title);
    expectNewestFirst(education, (degree) => degree.degree);
  });

  test("includes the resume's four role titles, six skill groups and two degrees", () => {
    expect(roles.map(({ title }) => title).sort()).toEqual([
      "Human Resources Coordinator",
      "Onsite Manager",
      "Restaurant Team Member",
      "Software Developer & Scrum Coordinator, QUT Industry Capstone (WIL)",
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

describe("public resume content", () => {
  test("separates SmartCookie model tests from the data access interface", () => {
    const project = projects.find(({ slug }) => slug === "smartcookie");
    expect(project?.outcome).toMatchObject({ value: 20, label: expect.stringContaining("getters and setters") });
    expect(project?.facts[0]).toEqual(project?.outcome);
    expect(project?.outcome.source).toMatch(/\/StudyGoalTest\.java$/u);
    expect(project?.facts[1]).toMatchObject({ value: 7, source: expect.stringMatching(/\/IStudyGoalDAO\.java$/u) });
  });

  test("includes the evidenced web, data, testing and delivery tools", () => {
    const skills = skillGroups.flatMap(({ items }) => items);
    expect(skills).toEqual(
      expect.arrayContaining([
        "FastAPI",
        "Power BI",
        "DAX",
        "pandas",
        "pytest",
        "JUnit",
        "Git",
        "GitHub Actions",
        "Excel",
      ]),
    );
  });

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
