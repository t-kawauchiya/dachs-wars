import { describe, expect, it } from "vitest";
import {
  CANNONS,
  FOODS,
  GRAVITY,
  LEGS,
  MAX_HEIGHT,
  MAX_STEP_DIFF,
  STAGE_HEIGHTS,
  TICK,
  TURN_LIMIT,
} from "./params";

// docs/game-design.md の決定に合っているかを確かめる。仮の値は、大小の順番だけを確かめる。
describe("params", () => {
  it("足は4〜10本", () => {
    expect(LEGS).toEqual({ min: 4, max: 10 });
  });

  it("砲台は1〜3門", () => {
    expect(CANNONS).toEqual({ min: 1, max: 3 });
  });

  it("隣のマスとの高低差は2段まで", () => {
    expect(MAX_STEP_DIFF).toBe(2);
  });

  it("ターン上限は15", () => {
    expect(TURN_LIMIT).toBe(15);
  });

  it("最初の地形は左右対称", () => {
    expect([...STAGE_HEIGHTS].reverse()).toEqual([...STAGE_HEIGHTS]);
  });

  it("最初の地形は、隣との高低差が2段以内で、高さが0から上限まで", () => {
    STAGE_HEIGHTS.forEach((h, i) => {
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(MAX_HEIGHT);
      const next = STAGE_HEIGHTS[i + 1];
      if (next !== undefined) expect(Math.abs(next - h)).toBeLessThanOrEqual(MAX_STEP_DIFF);
    });
  });

  it("全力で撃っても、弾は1コマで1列より多く進まない（壁をすり抜けないため）", () => {
    for (const food of Object.values(FOODS)) {
      expect(Math.sqrt(food.range * GRAVITY) * TICK).toBeLessThan(1);
    }
  });

  it("飛距離はジャーキー > チーズ > さつまいも", () => {
    expect(FOODS.jerky.range).toBeGreaterThan(FOODS.cheese.range);
    expect(FOODS.cheese.range).toBeGreaterThan(FOODS.sweetPotato.range);
  });

  it("においはチーズ > さつまいも > ジャーキー", () => {
    expect(FOODS.cheese.scent).toBeGreaterThan(FOODS.sweetPotato.scent);
    expect(FOODS.sweetPotato.scent).toBeGreaterThan(FOODS.jerky.scent);
  });

  it("食いつきはチーズ > さつまいも > ジャーキー", () => {
    expect(FOODS.cheese.bite).toBeGreaterThan(FOODS.sweetPotato.bite);
    expect(FOODS.sweetPotato.bite).toBeGreaterThan(FOODS.jerky.bite);
  });

  it("満腹感はさつまいも > ジャーキー > チーズ", () => {
    expect(FOODS.sweetPotato.fullness).toBeGreaterThan(FOODS.jerky.fullness);
    expect(FOODS.jerky.fullness).toBeGreaterThan(FOODS.cheese.fullness);
  });
});
