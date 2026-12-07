import { profile } from "../content";

/** The site's pages in menu order: each route's address and the label its menu link and title share. */
export const pages = [
  { href: "/", label: "Projects" },
  { href: "/about/", label: "About" },
  { href: "/contact/", label: "Contact" },
] as const;

/** A page's tab title: its menu label, then the name. */
export function pageTitle(label: (typeof pages)[number]["label"]): string {
  return `${label} | ${profile.name}`;
}

function withoutTrailingSlash(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** Whether a page address names the path in the address bar, with or without its trailing slash. */
export function isCurrent(href: string, pathname: string): boolean {
  return withoutTrailingSlash(href) === withoutTrailingSlash(pathname);
}
