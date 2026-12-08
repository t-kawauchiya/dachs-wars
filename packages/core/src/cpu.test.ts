import { describe, expect, it } from "vitest";
import { shoot } from "./ballistics";
import { chooseAction } from "./cpu";
import { type Build, newGame, step } from "./game";
import type { Action, GameState } from "./types";

const builds: readonly Build[] = [
  { legs: 4, cannons: ["cheese"] },
  { legs: 10, cannons: ["jerky", "cheese", "sweetPotato"] },
  { legs: 7, cannons: ["cheese", "sweetPotato"] },
];

const start = (seed: number): GameState => {
  const result = newGame(seed, [
    builds[seed % builds.length] as Build,
    builds[(seed + 1) % builds.length] as Build,
  ]);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
};

describe("chooseAction", () => {
  it("CPU 同士で最後まで試合をしても、返すアクションはすべて step が受け付ける", () => {
    for (let seed = 0; seed < 6; seed++) {
      let state = start(seed);
      while (state.outcome.kind === "ongoing") {
        const action = chooseAction(state);
        if (action === undefined) throw new Error("アクションがない");
        const result = step(state, action);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        state = result.state;
      }
    }
  });

  it("同じ状態からは、同じアクションになる", () => {
    for (let seed = 0; seed < 5; seed++) {
      expect(chooseAction(start(seed))).toEqual(chooseAction(start(seed)));
    }
  });

  it("勝てる手があれば、その手を選ぶ", () => {
    // 相手の犬（列10）は腰が残り5。列11から先は高さ1なので、餌で釣って1段登らせれば勝てる
    const state: GameState = {
      ...start(0),
      heights: Array.from({ length: 20 }, (_, i) => (i >= 11 ? 1 : 0)),
      dogs: [
        { back: 100, fullness: 0, legs: 4, cannons: ["cheese"], column: 2 },
        { back: 5, fullness: 0, legs: 4, cannons: ["cheese"], column: 10 },
      ],
      foods: [],
      turn: 0,
    };
    const action = chooseAction(state);
    if (action === undefined) throw new Error("アクションがない");
    const result = step(state, action);
    expect(result.ok && result.state.outcome).toEqual({ kind: "win", winner: 0, reason: "back" });
  });

  it("決着したあとの状態では、アクションを返さない", () => {
    expect(chooseAction({ ...start(0), outcome: { kind: "draw" } })).toBeUndefined();
  });

  it("前の状態は変えない", () => {
    const state = start(3);
    const copy = JSON.parse(JSON.stringify(state));
    chooseAction(state);
    expect(state).toEqual(copy);
  });

  it("最初の状態から、自分の後ろ（相手と反対側）へ餌を撃たない", () => {
    for (let seed = 0; seed < 12; seed++) {
      for (const turn of [0, 1] as const) {
        const state = { ...start(seed), turn };
        const action = chooseAction(state);
        if (action?.type !== "shoot") continue;
        const landed = landedOf(state, action);
        const mine = state.dogs[turn].column;
        expect(landed).not.toBeNull();
        if (turn === 0) expect(landed).toBeGreaterThan(mine);
        else expect(landed).toBeLessThan(mine);
      }
    }
  });

  it("どの手でも余裕の差が変わらない局面でも、ステージの外へ撃つ手を選ばない", () => {
    // 40列の平らな地面の両端にいるので、どの餌も相手のにおいの届く所まで飛ばない
    for (let seed = 0; seed < 12; seed++) {
      const base = start(seed);
      const state: GameState = {
        ...base,
        heights: Array(40).fill(0),
        foods: [],
        turn: 0,
        dogs: [
          { ...base.dogs[0], column: 0 },
          { ...base.dogs[1], column: 39 },
        ],
      };
      const action = chooseAction(state);
      if (action?.type !== "shoot") continue;
      expect(landedOf(state, action)).toBeGreaterThan(0);
    }
  });

  it("余裕の差が同じなら、相手の犬より自分の犬に近い列へ餌を撃たない", () => {
    // 40列の平らな地面の両端にいるので、どの餌も相手を釣れず、どの手も余裕の差が変わらない
    for (let seed = 0; seed < 12; seed++) {
      const base = newGame(seed, [
        { legs: 4, cannons: ["jerky"] },
        { legs: 4, cannons: ["cheese"] },
      ]);
      if (!base.ok) throw new Error(base.reason);
      const state: GameState = {
        ...base.state,
        heights: Array(40).fill(0),
        foods: [],
        turn: 0,
        dogs: [
          { ...base.state.dogs[0], column: 0 },
          { ...base.state.dogs[1], column: 39 },
        ],
      };
      const action = chooseAction(state);
      if (action?.type !== "shoot") continue;
      const landed = landedOf(state, action);
      expect(landed).not.toBeNull();
      expect(Math.abs((landed ?? 0) - 39)).toBeLessThan(landed ?? 0);
    }
  });

  it("試合の途中でも、余裕の差が同じなら、自分の後ろへ撃つ手を選ばない", () => {
    // CPU 同士の試合で出た局面（PR #51 のレビュー）。手番の犬は列15、相手は列6、列13にさつまいもがある。
    // 犬が動いたあとの盤面で比べていたころは、列17（自分の後ろ）へ撃っていた
    const state: GameState = {
      heights: [0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0],
      dogs: [
        { back: 95, fullness: 5, legs: 9, cannons: ["sweetPotato"], column: 6 },
        { back: 100, fullness: 20, legs: 7, cannons: ["cheese"], column: 15 },
      ],
      foods: [{ kind: "sweetPotato", column: 13 }],
      turn: 1,
      turnCount: 4,
      rng: -1938456109,
      outcome: { kind: "ongoing" },
    };
    const action = chooseAction(state);
    if (action?.type !== "shoot") return;
    expect(landedOf(state, action)).toBeLessThan(15);
  });
});

/** 手番のプレイヤーが action（shoot）を撃ったときに、餌が落ちる列 */
function landedOf(state: GameState, action: Extract<Action, { type: "shoot" }>): number | null {
  const result = shoot(state, action.cannon, action.aim);
  if (!result.ok) throw new Error(result.reason);
  const event = result.events[0];
  if (event?.type !== "shot") throw new Error("shot がない");
  return event.landed;
}
