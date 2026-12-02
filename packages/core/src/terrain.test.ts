import { describe, expect, it } from "vitest";
import { canPlaceStep, placeStep } from "./terrain";
import type { Dog, GameState } from "./types";

const dog = (column: number): Dog => ({
  back: 100,
  fullness: 0,
  legs: 4,
  cannons: ["jerky"],
  column,
});

// 高さ [0, 0, 1, 2, 0]、犬は列0と列4、餌は列1
const state: GameState = {
  heights: [0, 0, 1, 2, 0],
  dogs: [dog(0), dog(4)],
  foods: [{ kind: "cheese", column: 1 }],
  turn: 0,
  turnCount: 1,
  rng: 1,
  outcome: { kind: "ongoing" },
};

describe("canPlaceStep", () => {
  it("犬も餌もなく、高低差が2段以内なら置ける", () => {
    expect(canPlaceStep(state, 2)).toEqual({ ok: true });
  });

  it("ステージの外には置けない", () => {
    expect(canPlaceStep(state, -1)).toEqual({ ok: false, reason: "outOfStage" });
    expect(canPlaceStep(state, 5)).toEqual({ ok: false, reason: "outOfStage" });
    expect(canPlaceStep(state, 1.5)).toEqual({ ok: false, reason: "outOfStage" });
  });

  it("犬がいるマスには置けない", () => {
    expect(canPlaceStep(state, 4)).toEqual({ ok: false, reason: "dog" });
  });

  it("餌があるマスには置けない", () => {
    expect(canPlaceStep(state, 1)).toEqual({ ok: false, reason: "food" });
  });

  it("1段上げると隣との高低差が2段を超えるマスには置けない", () => {
    // 列3は高さ2で、右隣の列4は高さ0。上げると差が3段になる
    const s = { ...state, dogs: [dog(0), dog(2)] as const };
    expect(canPlaceStep(s, 3)).toEqual({ ok: false, reason: "tooSteep" });
  });

  it("端の列は、片側の隣だけを見る", () => {
    const s = { ...state, heights: [2, 0, 0, 0, 0], dogs: [dog(2), dog(3)] as const, foods: [] };
    expect(canPlaceStep(s, 0)).toEqual({ ok: false, reason: "tooSteep" });
    expect(canPlaceStep({ ...s, heights: [0, 0, 0, 0, 0] }, 0)).toEqual({ ok: true });
  });

  it("高さの上限（6段）までは置けるが、超えるマスには置けない", () => {
    const s = { ...state, heights: [0, 4, 5, 6, 5], dogs: [dog(0), dog(1)] as const, foods: [] };
    expect(canPlaceStep(s, 2)).toEqual({ ok: true });
    expect(canPlaceStep(s, 3)).toEqual({ ok: false, reason: "tooHigh" });
  });
});

describe("placeStep", () => {
  it("その列だけが1段高くなり、stepPlaced を返す", () => {
    const result = placeStep(state, 2);
    expect(result).toEqual({
      ok: true,
      state: { ...state, heights: [0, 0, 2, 2, 0] },
      events: [{ type: "stepPlaced", column: 2, height: 2 }],
    });
  });

  it("前の状態は変えない", () => {
    const before = JSON.parse(JSON.stringify(state));
    placeStep(state, 2);
    expect(state).toEqual(before);
  });

  it("置けないときは、状態を返さずに理由を返す", () => {
    expect(placeStep(state, 1)).toEqual({ ok: false, reason: "food" });
  });
});
