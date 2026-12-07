import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { HomeOnly } from "./HomeOnly";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

afterEach(cleanup);

test.each([
  ["/", true],
  ["/about/", false],
  ["/contact", false],
])("on %s the slider shows: %s", (pathname, shown) => {
  navigation.pathname = pathname;
  render(
    <HomeOnly>
      <p>Slider</p>
    </HomeOnly>,
  );
  expect(screen.queryByText("Slider") !== null).toBe(shown);
});
