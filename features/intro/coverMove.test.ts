import { describe, expect, test } from "vitest";
import { coverGeometry, crossingStep, restingPoint, trackScene } from "./coverMove";

function crop(frameWidth: number, frameHeight: number, ratio: number) {
  const width = Math.max(frameWidth, frameHeight * ratio);
  const height = width / ratio;
  return { width, left: (frameWidth - width) * 0.66, top: (frameHeight - height) * 0.76 };
}

describe("trackScene", () => {
  test("a step down from the cover switches to Projects, and smaller wobbles do not", () => {
    expect(trackScene("intro", crossingStep - 1, 0, 840)).toEqual({ scene: "intro", extreme: 0 });
    expect(trackScene("intro", crossingStep, 0, 840)).toEqual({ scene: "projects", extreme: crossingStep });
    expect(trackScene("intro", 300, 290, 840).scene).toBe("intro");
    expect(trackScene("intro", 839, 839, 840).scene).toBe("projects");
  });

  test("a step up from Projects switches back to the cover, counting from no further than Projects", () => {
    expect(trackScene("projects", 830, 840, 840)).toEqual({ scene: "projects", extreme: 840 });
    expect(trackScene("projects", 840 - crossingStep, 840, 840).scene).toBe("intro");
    expect(trackScene("projects", 2000, 900, 840)).toEqual({ scene: "projects", extreme: 840 });
    expect(trackScene("projects", 830, 840, 840).extreme).toBe(840);
    expect(trackScene("projects", 1, 100, 840).scene).toBe("intro");
  });
});

describe("restingPoint", () => {
  test("a page stopped part-way finishes on the end its scene shows", () => {
    expect(restingPoint("projects", 40, 840)).toBe(840);
    expect(restingPoint("intro", 700, 840)).toBe(0);
  });

  test("a page at or past either end, or within one step of its scene's end, is left alone", () => {
    expect(restingPoint("intro", 0, 840)).toBeUndefined();
    expect(restingPoint("intro", crossingStep - 1, 840)).toBeUndefined();
    expect(restingPoint("projects", 840 - crossingStep + 1, 840)).toBeUndefined();
    expect(restingPoint("projects", 840, 840)).toBeUndefined();
    expect(restingPoint("projects", 1200, 840)).toBeUndefined();
    expect(restingPoint("projects", 300, 0)).toBeUndefined();
  });
});

describe("coverGeometry", () => {
  test.each([
    ["wide", 1440, 670, 840],
    ["short", 1200, 520, 644],
    ["tall", 1280, 900, 1180],
    ["ultrawide", 2560, 1080, 1240],
  ])("the drawing's %s crop scales and shifts onto the wash's own crop", (_, width, artHeight, height) => {
    const ratio = 16 / 9;
    const { sourceWidth, scale, shift } = coverGeometry(width, artHeight, height, ratio);
    const from = crop(width, artHeight, ratio);
    const to = crop(width, height, ratio);
    expect(sourceWidth).toBeCloseTo(from.width);
    expect(sourceWidth * scale).toBeCloseTo(to.width);

    const anchor = { x: width * 0.66, y: artHeight * 0.76 + shift };
    expect(anchor.x).toBeCloseTo(to.left + to.width * 0.66);
    expect(anchor.y).toBeCloseTo(to.top + (to.width / ratio) * 0.76);
    const corners: readonly (readonly [number, number])[] = [
      [0, 0],
      [1, 1],
      [0.2, 0.9],
    ];
    for (const [u, v] of corners) {
      const x = anchor.x + (u - 0.66) * sourceWidth * scale;
      const y = anchor.y + (v - 0.76) * (sourceWidth / ratio) * scale;
      expect(x).toBeCloseTo(to.left + u * to.width);
      expect(y).toBeCloseTo(to.top + (v * to.width) / ratio);
    }
  });

  test("the drawing keeps the cover's crop at rest and only scales uniformly", () => {
    const { sourceWidth, scale, shift } = coverGeometry(1440, 670, 840, 16 / 9);
    expect(sourceWidth).toBe(1440);
    expect(sourceWidth * scale).toBeCloseTo((840 * 16) / 9);
    expect(shift).toBeCloseTo(170 * 0.76);
  });
});
