import type { Metadata } from "next";
import { profile, siteOrigin } from "../content";

export function pageMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: {
      type: "website",
      url: new URL(path, siteOrigin),
      siteName: profile.name,
      title,
      description,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: `${profile.name} — ${profile.claim}` }],
    },
  };
}
