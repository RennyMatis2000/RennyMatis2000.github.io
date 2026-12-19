import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { currentItem, focusLine } from "./index";

const pageArbitrary = fc.record({
  lead: fc.integer({ min: 0, max: 3_000 }),
  heights: fc.array(fc.integer({ min: 1, max: 6_000 }), { minLength: 1, maxLength: 8 }),
  viewport: fc.integer({ min: 200, max: 2_000 }),
});

type Page = { readonly lead: number; readonly heights: readonly number[]; readonly viewport: number };

function layOut({ lead, heights, viewport }: Page) {
  const tops = heights.map((_, index) => lead + heights.slice(0, index).reduce((sum, height) => sum + height, 0));
  const end = lead + heights.reduce((sum, height) => sum + height, 0);
  const maxScroll = Math.max(0, end - viewport);
  const view = (scrollTop: number) => ({
    tops: tops.map((top) => top - scrollTop),
    focus: focusLine(scrollTop, viewport, maxScroll),
  });
  return {
    maxScroll,
    view,
    at(scrollTop: number) {
      const { tops, focus } = view(scrollTop);
      return currentItem(tops, focus);
    },
  };
}

describe("currentItem", () => {
  test("names the tall section the focus line is in, not the one whose centre is nearest", () => {
    const tops = [900, 4_900, 5_600, 7_000].map((top) => top - 1_000);
    expect(currentItem(tops, 450)).toBe(0);
    expect(currentItem(tops, -200)).toBeUndefined();
    expect(currentItem(tops, 3_900)).toBe(1);
  });

  test("names the last item whose top has reached the focus line, for any heights", () => {
    fc.assert(
      fc.property(pageArbitrary, fc.double({ min: 0, max: 1, noNaN: true }), (page, share) => {
        const { maxScroll, view } = layOut(page);
        const { tops, focus } = view(share * maxScroll);
        const index = currentItem(tops, focus);
        if (index === undefined) {
          for (const top of tops) expect(top).toBeGreaterThan(focus);
          return;
        }
        expect(tops[index]).toBeLessThanOrEqual(focus);
        const next = tops[index + 1];
        if (next !== undefined) expect(next).toBeGreaterThan(focus);
      }),
      { numRuns: 500 },
    );
  });

  test("never moves back up the list as the page scrolls down", () => {
    fc.assert(
      fc.property(
        pageArbitrary,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (page, a, b) => {
          const { maxScroll, at } = layOut(page);
          const [upper, lower] = a <= b ? [a, b] : [b, a];
          expect(at(lower * maxScroll) ?? -1).toBeGreaterThanOrEqual(at(upper * maxScroll) ?? -1);
        },
      ),
      { numRuns: 500 },
    );
  });

  test("names no item at the page's start unless the first starts the page, and the last item at its end", () => {
    fc.assert(
      fc.property(pageArbitrary, (page) => {
        const { maxScroll, at } = layOut(page);
        fc.pre(maxScroll > 0);
        expect(at(0)).toBe(page.lead === 0 ? 0 : undefined);
        expect(at(maxScroll)).toBe(page.heights.length - 1);
      }),
      { numRuns: 500 },
    );
  });

  test("names nothing in an empty list", () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true }), (focus) => {
        expect(currentItem([], focus)).toBeUndefined();
      }),
      { numRuns: 100 },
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
