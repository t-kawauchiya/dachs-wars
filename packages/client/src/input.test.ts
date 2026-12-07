import { describe, expect, it } from "vitest";
import { aimFromDrag, columnAt, FULL_DRAG } from "./input";
import { CELL } from "./layout";

describe("columnAt", () => {
  it("画面の x から、その位置の列の番号を作る", () => {
    expect(columnAt(0)).toBe(0);
    expect(columnAt(CELL - 0.1)).toBe(0);
    expect(columnAt(CELL * 5 + 1)).toBe(5);
  });

  it("-0 は 0 にそろえる", () => {
    expect(Object.is(columnAt(-0), 0)).toBe(true);
    expect(Object.is(columnAt(-0.1 * 0), 0)).toBe(true);
  });
});

describe("aimFromDrag", () => {
  it("引っ張った向きと反対へ飛ぶ。画面の下は core の下", () => {
    // 左下へ引っ張ると、右上へ飛ぶ
    const aim = aimFromDrag({ x: 300, y: 300 }, { x: 300 - 60, y: 300 + 80 });
    expect(aim.x).toBeCloseTo(60 / FULL_DRAG);
    expect(aim.y).toBeCloseTo(80 / FULL_DRAG);
  });

  it("FULL_DRAG より長く引いても、長さは1になる", () => {
    const aim = aimFromDrag({ x: 0, y: 0 }, { x: -3 * FULL_DRAG, y: 4 * FULL_DRAG });
    expect(Math.sqrt(aim.x * aim.x + aim.y * aim.y)).toBeCloseTo(1);
    expect(aim.x).toBeCloseTo(0.6);
    expect(aim.y).toBeCloseTo(0.8);
  });

  it("動かさなければ aim は (0, 0) で、-0 にならない", () => {
    const aim = aimFromDrag({ x: 100, y: 100 }, { x: 100, y: 100 });
    expect(Object.is(aim.x, 0)).toBe(true);
    expect(Object.is(aim.y, 0)).toBe(true);
  });
});
