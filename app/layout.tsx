import type { Metadata } from "next";
import { Figtree, Newsreader } from "next/font/google";
import type { ReactNode } from "react";
import { profile, siteOrigin } from "../content";
import { PrePaint, Shell } from "../shell";
import "../styles";
import { pageMetadata } from "./metadata";

const text = Figtree({ subsets: ["latin"], display: "swap", variable: "--font-text" });
const heading = Newsreader({ subsets: ["latin"], display: "swap", variable: "--font-heading" });

export const metadata: Metadata = {
  ...pageMetadata("/", profile.name, profile.claim),
  metadataBase: new URL(siteOrigin),
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" } },
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" className={`${text.variable} ${heading.variable}`} suppressHydrationWarning>
      <head>
        <PrePaint />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
