import fc from "fast-check";
import { expect, test } from "vitest";
import { lapOffset, wrapPosition } from "./index";

test("the next project sits one below, and past the last the first comes round again", () => {
  expect([0, 1, 2].map((index) => lapOffset(index, 0, 3))).toEqual([0, 1, -1]);
  expect([0, 1, 2].map((index) => lapOffset(index, 2, 3))).toEqual([1, -1, 0]);
  expect([0, 1, 2].map((index) => lapOffset(index, 2.25, 3))).toEqual([0.75, -1.25, -0.25]);
  expect([0, 1, 2].map((index) => lapOffset(index, -1, 3))).toEqual([1, -1, 0]);
});

test("every offset stays within half a loop and lands on a copy of its project", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 12 }),
      fc.nat({ max: 11 }),
      fc.double({ min: -50, max: 50, noNaN: true }),
      (count, item, position) => {
        const index = item % count;
        const offset = lapOffset(index, position, count);
        expect(Math.abs(offset)).toBeLessThanOrEqual(count / 2 + 1e-9);
        const laps = (position + offset - index) / count;
        expect(Math.abs(laps - Math.round(laps))).toBeLessThan(1e-9);
      },
    ),
  );
});

test("wrapping keeps a position on the first lap", () => {
  expect([0, 1.25, 3, 4.5, -0.5, -3].map((position) => wrapPosition(position, 3))).toEqual([0, 1.25, 0, 1.5, 2.5, 0]);
  expect(wrapPosition(2, 0)).toBe(0);
  expect(lapOffset(2, 0.5, 0)).toBe(1.5);
});
