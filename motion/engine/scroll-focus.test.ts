import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { defaultTickShape, emphasis, focusLine, nearestProject, projectPosition, tickScale } from "./index";

const centresArbitrary = fc
  .uniqueArray(fc.double({ min: -5_000, max: 5_000, noNaN: true }), {
    minLength: 1,
    maxLength: 8,
    comparator: "SameValueZero",
  })
  .map((values) => values.toSorted((a, b) => a - b));
const focusArbitrary = fc.double({ min: -20_000, max: 20_000, noNaN: true });

describe("projectPosition", () => {
  test("names each project's centre and the halfway point between two", () => {
    const centres = [100, 600, 1_300];
    expect(centres.map((centre) => projectPosition(centres, centre))).toEqual([0, 1, 2]);
    expect(projectPosition(centres, 350)).toBe(0.5);
    expect(projectPosition(centres, 950)).toBe(1.5);
  });

  test("holds at the first and last project beyond them, and at 0 for no projects", () => {
    expect(projectPosition([100, 600], -1_000)).toBe(0);
    expect(projectPosition([100, 600], 9_000)).toBe(1);
    expect(projectPosition([], 500)).toBe(0);
  });

  test("stays inside the list and never moves backwards as the focus line moves down", () => {
    fc.assert(
      fc.property(centresArbitrary, focusArbitrary, focusArbitrary, (centres, a, b) => {
        const [upper, lower] = a <= b ? [a, b] : [b, a];
        const top = projectPosition(centres, upper);
        const bottom = projectPosition(centres, lower);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(bottom).toBeLessThanOrEqual(centres.length - 1);
        expect(bottom).toBeGreaterThanOrEqual(top);
      }),
      { numRuns: 500 },
    );
  });

  test("reaches every centre exactly", () => {
    fc.assert(
      fc.property(centresArbitrary, (centres) => {
        for (const [index, centre] of centres.entries()) expect(projectPosition(centres, centre)).toBe(index);
      }),
      { numRuns: 300 },
    );
  });
});

describe("nearestProject", () => {
  test("rounds to the nearest whole project inside the list", () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true }), fc.integer({ min: 1, max: 12 }), (position, count) => {
        const index = nearestProject(position, count);
        expect(Number.isInteger(index)).toBe(true);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(count);
        if (position >= -0.5 && position <= count - 0.5) expect(Math.abs(index - position)).toBeLessThanOrEqual(0.5);
      }),
      { numRuns: 500 },
    );
  });

  test("falls back to the first project for an empty list or a position that is not a number", () => {
    expect(nearestProject(1.2, 0)).toBe(0);
    expect(nearestProject(Number.NaN, 3)).toBe(0);
  });
});

describe("tickScale", () => {
  test("peaks at the tick and rests at 1 beyond its reach", () => {
    expect(tickScale(1, 1)).toBe(defaultTickShape.peak);
    expect(tickScale(1 + defaultTickShape.reach, 1)).toBe(1);
    expect(tickScale(Number.NaN, 1)).toBe(1);
  });

  test("is symmetric, bounded and shrinks as the position moves away", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -10, max: 10, noNaN: true }),
        fc.double({ min: 0, max: 3, noNaN: true }),
        fc.double({ min: 0, max: 3, noNaN: true }),
        (at, near, far) => {
          const [close, distant] = near <= far ? [near, far] : [far, near];
          const scale = tickScale(at + close, at);
          expect(tickScale(at - close, at)).toBeCloseTo(scale, 9);
          expect(scale).toBeGreaterThanOrEqual(1);
          expect(scale).toBeLessThanOrEqual(defaultTickShape.peak);
          expect(tickScale(at + distant, at)).toBeLessThanOrEqual(scale + 1e-12);
        },
      ),
      { numRuns: 500 },
    );
  });
});

describe("emphasis", () => {
  test("is full at the focus line and rests at the floor one project away", () => {
    expect(emphasis(0)).toEqual({ scale: 1, opacity: 1 });
    expect(emphasis(1)).toEqual(emphasis(-4));
    expect(emphasis(Number.POSITIVE_INFINITY)).toEqual(emphasis(1));
  });

  test("never grows as an image moves away and stays inside its floor", () => {
    fc.assert(
      fc.property(fc.double({ min: -3, max: 3, noNaN: true }), fc.double({ min: -3, max: 3, noNaN: true }), (a, b) => {
        const [near, far] = Math.abs(a) <= Math.abs(b) ? [a, b] : [b, a];
        const close = emphasis(near);
        const distant = emphasis(far);
        expect(distant.scale).toBeLessThanOrEqual(close.scale + 1e-12);
        expect(distant.opacity).toBeLessThanOrEqual(close.opacity + 1e-12);
        expect(distant.scale).toBeGreaterThanOrEqual(emphasis(1).scale);
        expect(distant.opacity).toBeGreaterThanOrEqual(emphasis(1).opacity);
      }),
      { numRuns: 500 },
    );
  });
});

describe("focusLine", () => {
  test("sits halfway down mid-page and at the top and bottom edges at either end", () => {
    expect(focusLine(1_000, 800, 3_000)).toBe(400);
    expect(focusLine(0, 800, 3_000)).toBe(0);
    expect(focusLine(3_000, 800, 3_000)).toBe(800);
    expect(focusLine(200, 800, 0)).toBe(400);
    expect(focusLine(150, 800, 300)).toBe(400);
  });

  test("stays in the viewport and moves down the page continuously as the page scrolls", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 4_000, noNaN: true }),
        fc.double({ min: 0, max: 20_000, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (viewport, maxScroll, a, b) => {
          const [upper, lower] = (a <= b ? [a, b] : [b, a]).map((share) => share * maxScroll);
          const top = focusLine(upper ?? 0, viewport, maxScroll);
          const bottom = focusLine(lower ?? 0, viewport, maxScroll);
          expect(top).toBeGreaterThanOrEqual(0);
          expect(bottom).toBeLessThanOrEqual(viewport);
          expect((lower ?? 0) + bottom).toBeGreaterThanOrEqual((upper ?? 0) + top - 1e-6);
          if (maxScroll > 0) {
            expect(focusLine(0, viewport, maxScroll)).toBe(0);
            expect(focusLine(maxScroll, viewport, maxScroll)).toBeCloseTo(viewport, 6);
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});
