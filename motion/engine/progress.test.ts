import fc from "fast-check";
import { expect, test } from "vitest";
import { pinProgress, stepIndex } from "./progress";

test("progress starts at the inset, clamps at release and tolerates an unpinned panel", () => {
  expect([800, 60, -140, -340, -900].map((top) => pinProgress(top, 60, 400))).toEqual([0, 0, 0.5, 1, 1]);
  expect(pinProgress(-1, 60, 0)).toBe(0);
  expect(pinProgress(-1, 60, -20)).toBe(0);
  expect([0, 0.249, 0.25, 0.5, 0.75, 1].map((p) => stepIndex(p, 4))).toEqual([0, 0, 1, 2, 3, 3]);
});

test("scrolling forward never reverses or indexes outside a nonempty sequence", () => {
  fc.assert(
    fc.property(
      fc.integer(),
      fc.integer(),
      fc.nat(),
      fc.integer({ min: 1, max: 100000 }),
      fc.integer({ min: 1, max: 500 }),
      (top, inset, delta, travel, count) => {
        const start = pinProgress(top, inset, travel);
        const end = pinProgress(top - delta, inset, travel);
        expect(start).toBeGreaterThanOrEqual(0);
        expect(end).toBeGreaterThanOrEqual(start);
        expect(end).toBeLessThanOrEqual(1);
        expect(stepIndex(end, count)).toBeGreaterThanOrEqual(stepIndex(start, count));
        expect(stepIndex(start, count)).toBeGreaterThanOrEqual(0);
        expect(stepIndex(end, count)).toBeLessThan(count);
        expect(stepIndex(pinProgress(inset - travel, inset, travel), count)).toBe(count - 1);
      },
    ),
  );
});
