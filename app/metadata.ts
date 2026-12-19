import type { Metadata } from "next";
import { profile, sections, siteOrigin, type SectionId } from "../content";

export function pageMetadata(
  path: string,
  title: string,
  description: string,
  image: { readonly url: string; readonly alt: string } = {
    url: "/og.png",
    alt: `${profile.name} — ${profile.claim}`,
  },
): Metadata {
  return {
    title,
    description,
    openGraph: {
      type: "website",
      url: new URL(path, siteOrigin),
      siteName: profile.name,
      title,
      description,
      images: [{ url: image.url, width: 1200, height: 630, alt: image.alt }],
    },
  };
}

/** The section an old page's address now leads to, and its address on the one page. */
export function movedTo(id: SectionId): { readonly label: string; readonly href: string } {
  const section = sections.find((entry) => entry.id === id);
  if (section === undefined) throw new Error(`No section has the id ${id}`);
  return { label: section.label, href: `/#${id}` };
}

/** An old page's metadata: kept out of search results, with the one page as its canonical address. */
export function movedMetadata(id: SectionId): Metadata {
  const title = `${movedTo(id).label} | ${profile.name}`;
  return {
    ...pageMetadata("/", title, profile.claim),
    robots: { index: false },
    alternates: { canonical: "/" },
  };
}
