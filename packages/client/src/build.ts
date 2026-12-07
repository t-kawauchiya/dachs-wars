// 試合前の組み立て。Phaser に依存しないので、テストできる。

import {
  BACK_MAX,
  type Build,
  CANNONS,
  type Cannons,
  type Dog,
  FOODS,
  type FoodKind,
  LEGS,
  moveDistance,
  stepDamage,
} from "@dachs/core";

/** CPU 戦か、1台での2人対戦か。CPU 戦では CPU がプレイヤー2 */
export type Mode = "cpu" | "pvp";

export type MatchSetup = { readonly mode: Mode; readonly builds: readonly [Build, Build] };

export const FOOD_KINDS = Object.keys(FOODS) as FoodKind[];

/** 砲台の並びを、1〜3門の Cannons にする。範囲の外なら undefined */
export function toCannons(foods: readonly FoodKind[]): Cannons | undefined {
  const [a, b, c] = foods;
  if (a === undefined || foods.length > CANNONS.max) return undefined;
  if (b === undefined) return [a];
  if (c === undefined) return [a, b];
  return [a, b, c];
}

/** CPU の組み立て。足、砲台の数、積む食べ物を、それぞれの範囲からランダムに選ぶ */
export function randomBuild(random: () => number): Build {
  const pick = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const count = pick(CANNONS.min, CANNONS.max);
  const foods = Array.from({ length: count }, () => FOOD_KINDS[pick(0, FOOD_KINDS.length - 1)]);
  const cannons = toCannons(foods.filter((f) => f !== undefined));
  return { legs: pick(LEGS.min, LEGS.max), cannons: cannons ?? ["jerky"] };
}

/** 組み立てが何に効くか。食べる前の、平らな地面からの値 */
export function buildEffects(build: Build): {
  /** 食いつきに足される、1ターンに歩くマス数 */
  readonly extraMove: number;
  /** 1段登るときの腰のダメージ（食べて重くなると増える） */
  readonly climbDamage: number;
} {
  const dog: Dog = {
    back: BACK_MAX,
    fullness: 0,
    legs: build.legs,
    cannons: build.cannons,
    column: 0,
  };
  return {
    extraMove: moveDistance(dog, { kind: "jerky", column: 0 }) - FOODS.jerky.bite,
    climbDamage: stepDamage(dog, 0, 1),
  };
}
