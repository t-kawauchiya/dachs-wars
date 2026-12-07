import { describe, expect, it } from "vitest";
import { chooseAction } from "./cpu";
import { type Build, newGame, step } from "./game";
import type { GameState } from "./types";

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
});
