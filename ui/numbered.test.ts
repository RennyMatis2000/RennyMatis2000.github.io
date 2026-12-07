import { expect, test } from "vitest";
import { numbered } from "./numbered";

test("numbers projects from 01 with two digits", () => {
  expect([0, 8, 9, 11].map(numbered)).toEqual(["01", "09", "10", "12"]);
});
