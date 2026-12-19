import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test } from "vitest";
import { useHydrated } from "./useHydrated";

afterEach(cleanup);

function Probe() {
  return <p>{useHydrated() ? "hydrated" : "static"}</p>;
}

test("useHydrated is false in the static HTML and true once rendered in the browser", () => {
  expect(renderToString(<Probe />)).toContain("static");
  render(<Probe />);
  expect(screen.getByText("hydrated")).toBeTruthy();
});
