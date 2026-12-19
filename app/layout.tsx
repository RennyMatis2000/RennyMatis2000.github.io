import type { Metadata } from "next";
import { Newsreader, Public_Sans, Schibsted_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { profile, siteOrigin } from "../content";
import { SkipLink, themeInitScript } from "../shell";
import "../styles";
import { pageMetadata } from "./metadata";

const text = Schibsted_Grotesk({ subsets: ["latin"], style: "normal", display: "optional", variable: "--font-text" });
const claim = Newsreader({
  subsets: ["latin"],
  style: "italic",
  display: "optional",
  variable: "--font-claim",
});
const card = Public_Sans({
  subsets: ["latin"],
  style: "normal",
  display: "optional",
  variable: "--font-card",
});
const cardTitle = Newsreader({
  subsets: ["latin"],
  weight: "500",
  style: "normal",
  display: "optional",
  variable: "--font-card-title",
});

const fontClasses = `${text.variable} ${claim.variable} ${card.variable} ${cardTitle.variable}`;

export const metadata: Metadata = {
  ...pageMetadata("/", profile.name, profile.claim),
  metadataBase: new URL(siteOrigin),
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" } },
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" className={fontClasses} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
