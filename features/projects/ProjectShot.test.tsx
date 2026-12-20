import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { projects } from "../../content";
import { chapterShotSizes, detailShotSizes, ProjectShot } from "./ProjectShot";

afterEach(cleanup);

test("ProjectShot uses chapter sizes by default, detail sizes for detail variant, and keeps the lead shot eager", () => {
  const lead = projects[0];
  const rest = projects[1];
  if (rest === undefined) throw new Error("Expected at least two projects");

  render(
    <>
      <ProjectShot image={lead.image} lead={true} variant="detail" />
      <ProjectShot image={rest.image} lead={false} />
    </>,
  );

  const first = screen.getByRole("img", { name: lead.image.alt });
  expect(first.getAttribute("sizes")).toBe(detailShotSizes);
  expect(first.getAttribute("loading")).toBe("eager");
  expect(first.getAttribute("fetchpriority")).toBe("high");
  expect(first.getAttribute("width")).toBe(String(lead.image.width));
  expect(first.getAttribute("height")).toBe(String(lead.image.height));

  const second = screen.getByRole("img", { name: rest.image.alt });
  expect(second.getAttribute("sizes")).toBe(chapterShotSizes);
  expect(chapterShotSizes).toContain("min(38rem, 46vw)");
  expect(second.getAttribute("srcset")).toContain("640w");
  expect(second.getAttribute("srcset")).toContain(`${rest.image.width}w`);
  expect(second.getAttribute("loading")).toBe("lazy");
  expect(second.getAttribute("fetchpriority")).toBe("auto");
});
