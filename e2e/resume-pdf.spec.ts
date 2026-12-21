import { expect, test } from "@playwright/test";
import { AnnotationType, getDocument, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  contactLinks,
  education,
  profile,
  projects,
  referees,
  resumeHref,
  resumeProfiles,
  roles,
  siteOrigin,
} from "../content";

const contactDestinations = [
  contactLinks.email.href,
  `${siteOrigin}/`,
  contactLinks.github.href,
  contactLinks.linkedin.href,
];
const rdfNamespace = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

function assertDestinations(links: readonly unknown[], expected: readonly string[] = contactDestinations) {
  const missing = new Set<string>(expected);
  for (const link of links) {
    if (
      !link ||
      typeof link !== "object" ||
      !("url" in link) ||
      !("unsafeUrl" in link) ||
      typeof link.url !== "string" ||
      link.url !== link.unsafeUrl ||
      !missing.delete(link.url)
    ) {
      throw new Error("Resume contains an unexpected link destination");
    }
  }
  if (missing.size > 0) throw new Error("Resume is missing a link destination");
}

async function readResume(data: Uint8Array) {
  const loading = getDocument({ data });
  try {
    const pdf = await loading.promise;
    const pages: string[] = [];
    const links: unknown[] = [];
    const structureTrees = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      pages.push(items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
      const annotations: unknown[] = await page.getAnnotations();
      links.push(
        ...annotations.filter(
          (annotation) =>
            annotation &&
            typeof annotation === "object" &&
            "annotationType" in annotation &&
            annotation.annotationType === AnnotationType.LINK,
        ),
      );
      structureTrees.push(await page.getStructTree());
    }

    const documentMetadata = await pdf.getMetadata();
    return {
      pageCount: pdf.numPages,
      text: pages.join("\n").normalize("NFKC").replaceAll(/\s+/gu, " "),
      links,
      structureTrees,
      info: documentMetadata.info,
      metadata: metadataStrings(documentMetadata),
    };
  } finally {
    await loading.destroy();
  }
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function metadataStrings({ info, metadata }: Awaited<ReturnType<PDFDocumentProxy["getMetadata"]>>): string[] {
  const strings = [...Object.keys(info), ...Object.values(info).filter(isString)];
  if ("Custom" in info && info.Custom instanceof Map) {
    for (const [key, value] of info.Custom) {
      if (isString(key)) strings.push(key);
      if (isString(value)) strings.push(value);
    }
  }
  if (metadata) {
    const raw: unknown = metadata.getRaw();
    if (isString(raw)) strings.push(raw);
    const fields: Iterable<readonly [unknown, unknown]> = metadata;
    for (const [, value] of fields) {
      if (isString(value)) strings.push(value);
      if (Array.isArray(value)) strings.push(...value.filter(isString));
    }
  }
  return strings;
}

function contactAddresses(text: string): string[] {
  return (text.match(/[\w.+-]+\s*@\s*[\w-]+(?:\s*\.\s*[\w-]+)+/gu) ?? []).map((address) =>
    address.replaceAll(/\s/gu, ""),
  );
}

function expectNoPhoneNumber(text: string) {
  const withoutProfileLinks = text
    .replaceAll(contactLinks.github.href, " ")
    .replaceAll(contactLinks.linkedin.href, " ");
  const numbers = [...withoutProfileLinks.matchAll(/\+?\d(?:[\s()./+_\p{Pd}−·•‧∙・⋅⸱⸳●⁃ー]{0,3}\d)*/gu)];
  expect(numbers.some(([number]) => number.replaceAll(/\D/gu, "").length >= 8)).toBe(false);
}

function expectPublicMetadata(strings: readonly string[]) {
  for (const string of strings) {
    const text = string.normalize("NFKC").replaceAll(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, "");
    expect(
      contactAddresses(text).every((address) => address.toLowerCase() === profile.email.toLowerCase()),
      "PDF metadata contains an unlisted email address",
    ).toBe(true);
    expectNoPhoneNumber(
      text
        .replaceAll(rdfNamespace, " ")
        .replace(/^D:\d{14}(?:Z|[+-]\d{2}'\d{2}')?$/u, "")
        .replaceAll(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})\b/gu, " "),
    );
  }
}

function contactFixture(
  destinations: readonly string[],
  { infoAuthor = profile.name, xmpCreator = profile.name }: { infoAuthor?: string; xmpCreator?: string } = {},
): Uint8Array {
  const stream = `BT /F1 12 Tf 20 200 Td (${profile.email}) Tj 0 -20 Td (${profile.github}) Tj 0 -20 Td (${profile.linkedin}) Tj ET`;
  const firstAnnotation = 6;
  const annotations = destinations.map((href, index) => {
    const bottom = 155 + (destinations.length - 1 - index) * 20;
    return `<< /Type /Annot /Subtype /Link /Rect [20 ${bottom} 360 ${bottom + 17}] /A << /S /URI /URI (${href}) >> >>`;
  });
  const refs = annotations.map((_, index) => `${firstAnnotation + index} 0 R`).join(" ");
  const infoRef = firstAnnotation + annotations.length;
  const metadataRef = infoRef + 1;
  const xmp = `<rdf:RDF xmlns:rdf="${rdfNamespace}"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator><rdf:Seq><rdf:li>${xmpCreator}</rdf:li></rdf:Seq></dc:creator></rdf:Description></rdf:RDF>`;
  const objects = [
    `<< /Type /Catalog /Pages 2 0 R /Metadata ${metadataRef} 0 R >>`,
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [${[0, 0, 400, 300].join(" ")}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R /Annots [${refs}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    ...annotations,
    `<< /Author (${infoAuthor}) >>`,
    `<< /Type /Metadata /Subtype /XML /Length ${xmp.length} >>\nstream\n${xmp}\nendstream`,
  ];
  let pdf = "%PDF-1.7\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} ${String(0).padStart(5, "0")} n \n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n${"0".repeat(10)} 65535 f \n${offsets.join("")}trailer\n<< /Root 1 0 R /Info ${infoRef} 0 R /Size ${objects.length + 1} >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

test("rejects a wrong clickable destination even when the visible contact text is correct", async () => {
  const valid = await readResume(contactFixture(contactDestinations));
  const wrongMailbox = ["unlisted", ["example", "invalid"].join(".")].join("@");
  const wrong = await readResume(
    contactFixture([`mailto:${wrongMailbox}`, `${siteOrigin}/`, contactLinks.github.href, contactLinks.linkedin.href]),
  );
  expect(wrong.text).toBe(valid.text);
  for (const text of [profile.email, profile.github, profile.linkedin]) expect(wrong.text).toContain(text);
  expect(() => assertDestinations(valid.links)).not.toThrow();
  expect(() => assertDestinations(wrong.links)).toThrow("Resume contains an unexpected link destination");
  expect(() => expectPublicMetadata(valid.metadata)).not.toThrow();

  const privateInfo = await readResume(contactFixture(contactDestinations, { infoAuthor: wrongMailbox }));
  const privateXmp = await readResume(
    contactFixture(contactDestinations, { xmpCreator: wrongMailbox.replace("@", "&#64;") }),
  );
  expect(() => expectPublicMetadata(privateInfo.metadata)).toThrow("PDF metadata contains an unlisted email address");
  expect(() => expectPublicMetadata(privateXmp.metadata)).toThrow("PDF metadata contains an unlisted email address");
});

test("the served resume is readable and holds only public contact details", async ({ request }) => {
  const response = await request.get(resumeHref);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");

  const { pageCount, text, links, structureTrees, info, metadata } = await readResume(
    new Uint8Array(await response.body()),
  );
  expect(pageCount).toBe(2);
  for (const tree of structureTrees) expect(tree).toBeTruthy();
  expect(info).toMatchObject({ Title: `${profile.name} - Resume` });
  for (const line of [profile.claim, profile.summary]) expect(text).toContain(line);
  expect(text).toMatch(/Relevant experience.*Selected projects.*Other employment/u);
  const selected = resumeProfiles.software.projects.map((slug) => {
    const project = projects.find((entry) => entry.slug === slug);
    if (!project?.resumeSummary || project.repo.visibility !== "public")
      throw new Error(`Invalid resume project: ${slug}`);
    return project;
  });
  expect(selected.length).toBeGreaterThanOrEqual(2);
  expect(selected.length).toBeLessThanOrEqual(4);
  for (const { title, resumeSummary } of selected) expect(text).toContain(`${title} ${resumeSummary}`);
  for (const { title } of roles) expect(text).toContain(title);
  const monthLabel = new Intl.DateTimeFormat("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });
  for (const degree of education) {
    expect(text).toContain(`${degree.degree} ${degree.institution}`);
    expect(text).toContain(`GPA ${degree.gpa.value}/${degree.gpa.scale}`);
    if (degree.showGraduation) {
      const month = monthLabel.format(new Date(`${degree.end}-01`));
      expect(text).toContain(`Graduated ${month}`);
    }
  }
  expect(text).not.toMatch(/expected/i);
  expect(referees).toHaveLength(2);
  for (const { name, role, org } of referees) {
    expect(text).toContain(`${name} ${role}, ${org}`);
  }
  expect(text).toContain("Contact details available on request");
  expect(contactAddresses(text)).toEqual([profile.email]);
  expectNoPhoneNumber(text);
  assertDestinations(links, [...contactDestinations, ...selected.map(({ repo }) => repo.url)]);
  expectPublicMetadata(metadata);
});
