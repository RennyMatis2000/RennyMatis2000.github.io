import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Rolling } from "./Rolling";

afterEach(cleanup);

test("Rolling stacks one layer per item, in order, and counts them for the roll", () => {
  const items = [
    { key: "first", content: "First" },
    { key: "second", content: "Second" },
    { key: "third", content: <strong>Third</strong> },
  ];
  const { container } = render(<Rolling items={items} />);

  const layers = Array.from(container.querySelectorAll<HTMLElement>("[data-roll-item]"));
  expect(layers.map((layer) => layer.dataset.rollItem)).toEqual(["first", "second", "third"]);
  expect(layers.map((layer) => layer.textContent)).toEqual(["First", "Second", "Third"]);
  expect(layers.map((layer) => layer.style.getPropertyValue("--roll-layer"))).toEqual(["0", "1", "2"]);
  expect(layers[0]?.parentElement?.style.getPropertyValue("--roll-count")).toBe("3");
});
