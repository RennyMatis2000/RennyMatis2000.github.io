import { describe, expect, test } from "vitest";
import { depthPitch, indexAt, loopOffset, nearestPosition, noteOpacity, settle, slideLook } from "./hop";

describe("the looping row", () => {
  test("measures every card's offset the short way round", () => {
    expect([0, 1, 2, 3, 4].map((index) => loopOffset(index, 0, 5))).toEqual([0, 1, 2, -2, -1]);
    expect([0, 1, 2, 3, 4].map((index) => loopOffset(index, 4, 5))).toEqual([1, 2, -2, -1, 0]);
    expect(loopOffset(1, 0.5, 5)).toBe(0.5);
    expect(loopOffset(0, -7, 5)).toBe(2);
  });

  test("names the project in the middle for any whole or fractional position", () => {
    expect(indexAt(0, 5)).toBe(0);
    expect(indexAt(5, 5)).toBe(0);
    expect(indexAt(-1, 5)).toBe(4);
    expect(indexAt(2.4, 5)).toBe(2);
  });

  test("reaches a clicked card the short way round, so 05 to 01 is one step forwards", () => {
    expect(nearestPosition(0, 4, 5)).toBe(5);
    expect(nearestPosition(4, 0, 5)).toBe(-1);
    expect(nearestPosition(2, 10, 5)).toBe(12);
  });
});

describe("each hop", () => {
  test("starts at rest, lands on its target and settles back from just past it", () => {
    expect(settle(0)).toBe(0);
    expect(settle(1)).toBe(1);
    const samples = Array.from({ length: 101 }, (_, i) => settle(i / 100));
    expect(Math.max(...samples)).toBeGreaterThan(1);
    expect(Math.max(...samples)).toBeLessThan(1.1);
  });

  test("shows a project's note fully in the middle and hides it halfway to the next", () => {
    expect(noteOpacity(0)).toBe(1);
    expect(noteOpacity(0.25)).toBe(0.5);
    expect(noteOpacity(-0.5)).toBe(0);
    expect(noteOpacity(2)).toBe(0);
  });
});

describe("how a card looks", () => {
  test("flat rows slide cards sideways by the measured pitch without fading them", () => {
    expect(slideLook(-1, false, 323)).toEqual({ transform: "translateX(-323.00px)", opacity: 1, layer: 0 });
  });

  test("rows with depth keep the middle card whole and turn its neighbours towards it", () => {
    expect(slideLook(0, true, 0)).toEqual({
      transform: "translateX(0.00px) translateZ(0.0px) rotateY(0.00deg) scale(1.0000)",
      opacity: 1,
      layer: 10,
    });
    const right = slideLook(1, true, 0);
    expect(right.transform).toBe("translateX(424.00px) translateZ(-140.0px) rotateY(-22.00deg) scale(0.8400)");
    expect(right.opacity).toBe(0.62);
    expect(slideLook(-1, true, 0).transform).toContain("rotateY(22.00deg)");
    expect(slideLook(2, true, 0).opacity).toBe(0.18);
    expect(slideLook(2, true, 0).layer).toBeLessThan(right.layer);
  });

  test("rows with depth space all five cards by the measured pitch, capped at the widest spacing", () => {
    expect(depthPitch(1440)).toBe(324);
    expect(depthPitch(1200)).toBe(270);
    expect(depthPitch(2560)).toBe(424);
    expect(slideLook(-2, true, 324).transform).toContain("translateX(-648.00px)");
    expect(slideLook(1, true, 324).opacity).toBe(0.62);
    expect(slideLook(2, true, 324).opacity).toBe(0.18);
  });
});
