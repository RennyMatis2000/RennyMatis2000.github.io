import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { projects } from "../../content";
import { ProjectPips } from "./ProjectPips";

afterEach(cleanup);

const extra = [...projects, { slug: "fourth-project", title: "Fourth project" }];

test.each([{ list: projects }, { list: extra }])("shows one pip per project ($list.length)", ({ list }) => {
  render(<ProjectPips projects={list} onSelect={() => undefined} />);

  const pips = within(screen.getByRole("navigation", { name: "Projects" })).getAllByRole("link");
  expect(pips.map((pip) => pip.textContent)).toEqual(list.map(({ title }) => title));
  expect(pips.map((pip) => pip.getAttribute("href"))).toEqual(list.map(({ slug }) => `#${slug}`));
  expect(document.querySelectorAll("[data-tick]")).toHaveLength(list.length);
  expect(document.querySelector("[data-pip-title]")?.textContent).toBe(list[0]?.title);
  expect(document.querySelector("[data-project-pips]")?.textContent).not.toMatch(/\d+ \/ \d+/);
});

test("a pip hands its project to onSelect instead of jumping", () => {
  const onSelect = vi.fn();
  render(<ProjectPips projects={projects} onSelect={onSelect} />);

  const last = projects.length - 1;
  const pip = screen.getByRole("link", { name: projects[last]?.title });
  const followed = fireEvent.click(pip);
  expect(followed).toBe(false);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(last);
});
