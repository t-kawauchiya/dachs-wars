import { CANNONS, LEGS, newGame } from "@dachs/core";
import { describe, expect, it } from "vitest";
import { buildEffects, randomBuild, toCannons } from "./build";

describe("toCannons", () => {
  it("1〜3門なら、その並びのまま返す", () => {
    expect(toCannons(["cheese"])).toEqual(["cheese"]);
    expect(toCannons(["cheese", "jerky", "sweetPotato"])).toEqual([
      "cheese",
      "jerky",
      "sweetPotato",
    ]);
  });

  it("0門と4門は undefined", () => {
    expect(toCannons([])).toBeUndefined();
    expect(toCannons(["cheese", "cheese", "cheese", "cheese"])).toBeUndefined();
  });
});

describe("randomBuild", () => {
  it("足と砲台の数が範囲に収まり、そのまま試合を始められる", () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999999]) {
      const build = randomBuild(() => r);
      expect(build.legs).toBeGreaterThanOrEqual(LEGS.min);
      expect(build.legs).toBeLessThanOrEqual(LEGS.max);
      expect(build.cannons.length).toBeGreaterThanOrEqual(CANNONS.min);
      expect(build.cannons.length).toBeLessThanOrEqual(CANNONS.max);
      expect(newGame(1, [build, build]).ok).toBe(true);
    }
  });

  it("乱数が最小なら一番少なく、最大なら一番多く選ぶ", () => {
    expect(randomBuild(() => 0)).toEqual({ legs: LEGS.min, cannons: ["jerky"] });
    expect(randomBuild(() => 0.999999).legs).toBe(LEGS.max);
    expect(randomBuild(() => 0.999999).cannons.length).toBe(CANNONS.max);
  });
});

describe("buildEffects", () => {
  it("足が多いほど、歩く数が増え、登るときの腰のダメージが減る", () => {
    const few = buildEffects({ legs: LEGS.min, cannons: ["cheese"] });
    const many = buildEffects({ legs: LEGS.max, cannons: ["cheese"] });
    expect(many.extraMove).toBeGreaterThan(few.extraMove);
    expect(many.climbDamage).toBeLessThan(few.climbDamage);
    expect(few.extraMove).toBe(0);
  });

  it("砲台が多いほど重くなり、登るときの腰のダメージが増える", () => {
    const one = buildEffects({ legs: 4, cannons: ["cheese"] });
    const three = buildEffects({ legs: 4, cannons: ["cheese", "cheese", "cheese"] });
    expect(three.climbDamage).toBeGreaterThan(one.climbDamage);
  });
});
