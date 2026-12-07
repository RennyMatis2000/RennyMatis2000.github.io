import { describe, expect, test } from "vitest";
import { profile } from "../content";
import { pages } from "../shell";
import { metadata as about } from "./about/page";
import { metadata as contact } from "./contact/page";
import { metadata as home } from "./page";

const routes = { "/": home, "/about/": about, "/contact/": contact };

describe("each route", () => {
  test.each(pages)("$href sets its own title, led by its menu label $label", ({ href, label }) => {
    expect(routes[href].title).toBe(`${label} | ${profile.name}`);
  });

  test("no two routes share a title", () => {
    const titles = Object.values(routes).map(({ title }) => title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
