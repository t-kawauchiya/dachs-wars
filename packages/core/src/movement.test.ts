import { describe, expect, it } from "vitest";
import { moveDog, stepDamage, targetFood, weight } from "./movement";
import { FOODS } from "./params";
import type { Cannons, Dog, Food, GameState } from "./types";

const dog = (column: number, extra: Partial<Dog> = {}): Dog => ({
  back: 100,
  fullness: 0,
  legs: 4,
  cannons: ["jerky"],
  column,
  ...extra,
});

/** 30列の地形。犬はプレイヤー0が列10、プレイヤー1が列29 */
const state = (
  foods: readonly Food[],
  options: { heights?: readonly number[]; dog0?: Partial<Dog> } = {},
): GameState => ({
  heights: options.heights ?? Array(30).fill(0),
  dogs: [dog(10, options.dog0), dog(29)],
  foods,
  turn: 0,
  turnCount: 1,
  rng: 1,
  outcome: { kind: "ongoing" },
});

describe("targetFood", () => {
  it("においが届く距離の餌に気づき、届かない餌には気づかない", () => {
    const scent = FOODS.cheese.scent;
    expect(targetFood(state([{ kind: "cheese", column: 10 + scent }]), 0)).toEqual({
      kind: "cheese",
      column: 10 + scent,
    });
    expect(targetFood(state([{ kind: "cheese", column: 10 + scent + 1 }]), 0)).toBeUndefined();
    expect(targetFood(state([{ kind: "cheese", column: 10 - scent - 1 }]), 0)).toBeUndefined();
  });

  it("気づいた餌が複数あるときは、いちばん近い餌に向かう", () => {
    const near = { kind: "cheese", column: 8 } as const;
    expect(targetFood(state([{ kind: "cheese", column: 13 }, near]), 0)).toBe(near);
  });

  it("同じ距離なら食いつきの強い餌、それも同じなら先に落ちた餌に向かう", () => {
    const sweetPotato = { kind: "sweetPotato", column: 8 } as const;
    const cheese = { kind: "cheese", column: 12 } as const;
    expect(targetFood(state([sweetPotato, cheese]), 0)).toBe(cheese);
    const first = { kind: "cheese", column: 12 } as const;
    expect(targetFood(state([first, { kind: "cheese", column: 8 }]), 0)).toBe(first);
  });
});

describe("weight と stepDamage", () => {
  it("体重は、砲台が多いほど、満腹が多いほど重い", () => {
    const cannons: Cannons = ["jerky", "cheese", "sweetPotato"];
    expect(weight(dog(0, { cannons }))).toBeGreaterThan(weight(dog(0)));
    expect(weight(dog(0, { fullness: 50 }))).toBeGreaterThan(weight(dog(0)));
  });

  it("段差を登ると腰が減り、足が多いほど小さく、砲台が多いほど大きい", () => {
    const base = stepDamage(dog(0), 0, 1);
    expect(base).toBeGreaterThan(0);
    expect(stepDamage(dog(0, { legs: 10 }), 0, 1)).toBeLessThan(base);
    expect(stepDamage(dog(0, { cannons: ["jerky", "jerky", "jerky"] }), 0, 1)).toBeGreaterThan(
      base,
    );
  });

  it("2段登ると1段の2倍、降りると登りの半分、平らなら0", () => {
    const up = stepDamage(dog(0), 0, 1);
    expect(stepDamage(dog(0), 0, 2)).toBe(up * 2);
    expect(stepDamage(dog(0), 2, 0)).toBe(up);
    expect(stepDamage(dog(0), 1, 0)).toBe(Math.floor(up / 2));
    expect(stepDamage(dog(0), 1, 1)).toBe(0);
  });
});

describe("moveDog", () => {
  it("食いつきのマス数だけ餌に向かって進み、1マスごとに moved を返す", () => {
    const result = moveDog(state([{ kind: "cheese", column: 15 }]), 0);
    expect(result.state.dogs[0].column).toBe(10 + FOODS.cheese.bite);
    expect(result.events).toEqual([
      { type: "moved", player: 0, from: 10, to: 11 },
      { type: "moved", player: 0, from: 11, to: 12 },
      { type: "moved", player: 0, from: 12, to: 13 },
    ]);
  });

  it("左にある餌には左へ進む", () => {
    const result = moveDog(state([{ kind: "cheese", column: 6 }]), 0);
    expect(result.state.dogs[0].column).toBe(10 - FOODS.cheese.bite);
  });

  it("足が多いと、補正の分だけ多く進む", () => {
    const foods = [{ kind: "cheese", column: 15 }] as const;
    expect(moveDog(state(foods, { dog0: { legs: 7 } }), 0).state.dogs[0].column).toBe(14);
    expect(moveDog(state(foods, { dog0: { legs: 10 } }), 0).state.dogs[0].column).toBe(15);
  });

  it("餌を通り越さず、餌のある列で止まる", () => {
    const result = moveDog(state([{ kind: "cheese", column: 11 }]), 0);
    expect(result.state.dogs[0].column).toBe(11);
  });

  it("気づいた餌がなければ、動かない", () => {
    const before = state([{ kind: "jerky", column: 20 }]);
    expect(moveDog(before, 0)).toEqual({ state: before, events: [] });
  });

  it("段差を登ると、moved のあとに backDamaged を返す", () => {
    const heights = Array.from({ length: 30 }, (_, i) => (i >= 12 ? 1 : 0));
    const result = moveDog(state([{ kind: "cheese", column: 13 }], { heights }), 0);
    const amount = stepDamage(dog(10), 0, 1);
    expect(result.events).toEqual([
      { type: "moved", player: 0, from: 10, to: 11 },
      { type: "moved", player: 0, from: 11, to: 12 },
      { type: "backDamaged", player: 0, amount, back: 100 - amount },
      { type: "moved", player: 0, from: 12, to: 13 },
    ]);
    expect(result.state.dogs[0].back).toBe(100 - amount);
  });

  it("腰が0になったら、そこで止まる。腰は0より下にならない", () => {
    const heights = Array.from({ length: 30 }, (_, i) => (i >= 11 ? 2 : 0));
    const result = moveDog(
      state([{ kind: "cheese", column: 13 }], { heights, dog0: { back: 3 } }),
      0,
    );
    expect(result.state.dogs[0]).toMatchObject({ column: 11, back: 0 });
    expect(result.events.at(-1)).toEqual({ type: "backDamaged", player: 0, amount: 3, back: 0 });
  });

  it("相手の犬は変えず、前の状態も変えない", () => {
    const before = state([{ kind: "cheese", column: 15 }]);
    const copy = JSON.parse(JSON.stringify(before));
    const result = moveDog(before, 0);
    expect(before).toEqual(copy);
    expect(result.state.dogs[1]).toBe(before.dogs[1]);
  });

  it("プレイヤー1の犬も動かせる", () => {
    const before = state([{ kind: "cheese", column: 27 }]);
    const result = moveDog(before, 1);
    expect(result.state.dogs[1].column).toBe(27);
    expect(result.state.dogs[0]).toBe(before.dogs[0]);
  });
});
