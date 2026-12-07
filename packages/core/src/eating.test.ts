import { describe, expect, it } from "vitest";
import { eat } from "./eating";
import { FOODS, FULLNESS_MAX } from "./params";
import type { Dog, Food, GameState } from "./types";

const dog = (column: number, fullness = 0): Dog => ({
  back: 100,
  fullness,
  legs: 4,
  cannons: ["jerky"],
  column,
});

/** 犬はプレイヤー0が列5、プレイヤー1が列15 */
const state = (foods: readonly Food[], fullness = 0): GameState => ({
  heights: Array(20).fill(0),
  dogs: [dog(5, fullness), dog(15)],
  foods,
  turn: 0,
  turnCount: 1,
  rng: 1,
  outcome: { kind: "ongoing" },
});

describe("eat", () => {
  it("いる列の餌を食べ、満腹が満腹感の分だけ増え、餌は消える", () => {
    const other = { kind: "jerky", column: 8 } as const;
    const result = eat(state([{ kind: "sweetPotato", column: 5 }, other]), 0);
    expect(result.state.dogs[0].fullness).toBe(FOODS.sweetPotato.fullness);
    expect(result.state.foods).toEqual([other]);
    expect(result.events).toEqual([
      { type: "ate", player: 0, food: "sweetPotato", fullness: FOODS.sweetPotato.fullness },
    ]);
  });

  it("同じ列に餌が2つ以上あれば、落ちた順にすべて食べる", () => {
    const result = eat(
      state([
        { kind: "cheese", column: 5 },
        { kind: "jerky", column: 5 },
      ]),
      0,
    );
    const afterCheese = FOODS.cheese.fullness;
    const afterJerky = afterCheese + FOODS.jerky.fullness;
    expect(result.events).toEqual([
      { type: "ate", player: 0, food: "cheese", fullness: afterCheese },
      { type: "ate", player: 0, food: "jerky", fullness: afterJerky },
    ]);
    expect(result.state.foods).toEqual([]);
  });

  it("満腹は FULLNESS_MAX を超えない", () => {
    const result = eat(state([{ kind: "sweetPotato", column: 5 }], FULLNESS_MAX - 1), 0);
    expect(result.state.dogs[0].fullness).toBe(FULLNESS_MAX);
    expect(result.events).toEqual([
      { type: "ate", player: 0, food: "sweetPotato", fullness: FULLNESS_MAX },
    ]);
  });

  it("いる列に餌がなければ、何も起きない", () => {
    const before = state([{ kind: "cheese", column: 6 }]);
    expect(eat(before, 0)).toEqual({ state: before, events: [] });
  });

  it("プレイヤー1の犬も食べられ、相手の犬と前の状態は変えない", () => {
    const before = state([{ kind: "cheese", column: 15 }]);
    const copy = JSON.parse(JSON.stringify(before));
    const result = eat(before, 1);
    expect(result.state.dogs[1].fullness).toBe(FOODS.cheese.fullness);
    expect(result.state.dogs[0]).toBe(before.dogs[0]);
    expect(before).toEqual(copy);
  });
});
