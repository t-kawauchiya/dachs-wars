import { describe, expect, it } from "vitest";
import { type Build, newGame, step } from "./game";
import { BACK_MAX, FOODS, START_COLUMNS, TURN_LIMIT } from "./params";
import type { Action, GameEvent, GameState } from "./types";

const build: Build = { legs: 4, cannons: ["cheese", "jerky"] };

const start = (seed = 1): GameState => {
  const result = newGame(seed, [build, build]);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
};

/** 平らな30列の地面。犬は列10と列20。手番はプレイヤー0 */
const flat = (extra: Partial<GameState> = {}): GameState => ({
  ...start(),
  heights: Array(30).fill(0),
  dogs: [
    { back: 100, fullness: 0, legs: 4, cannons: ["cheese"], column: 10 },
    { back: 100, fullness: 0, legs: 4, cannons: ["cheese"], column: 20 },
  ],
  turn: 0,
  ...extra,
});

const run = (state: GameState, actions: readonly Action[]) => {
  const events: GameEvent[][] = [];
  let current = state;
  for (const action of actions) {
    const result = step(current, action);
    if (!result.ok) throw new Error(result.reason);
    current = result.state;
    events.push([...result.events]);
  }
  return { state: current, events };
};

describe("newGame", () => {
  it("組み立てどおりの犬が、最初の位置に、腰が満タン・満腹0で並ぶ", () => {
    const state = start();
    expect(state.dogs[0]).toEqual({
      back: BACK_MAX,
      fullness: 0,
      legs: 4,
      cannons: ["cheese", "jerky"],
      column: START_COLUMNS[0],
    });
    expect(state.dogs[1].column).toBe(START_COLUMNS[1]);
    expect(state).toMatchObject({ foods: [], turnCount: 1, outcome: { kind: "ongoing" } });
  });

  it("足が LEGS の範囲の外なら、状態を作らず、どのプレイヤーかを返す", () => {
    for (const legs of [3, 11, 4.5]) {
      expect(newGame(1, [build, { ...build, legs }])).toEqual({
        ok: false,
        reason: "invalidLegs",
        player: 1,
      });
    }
    expect(newGame(1, [{ ...build, legs: 10 }, build]).ok).toBe(true);
  });

  it("先攻はシードで決まり、同じシードなら同じ先攻になる。シードによってどちらも先攻になる", () => {
    const turns = Array.from({ length: 20 }, (_, seed) => start(seed).turn);
    expect(turns).toEqual(Array.from({ length: 20 }, (_, seed) => start(seed).turn));
    expect(new Set(turns)).toEqual(new Set([0, 1]));
  });
});

describe("step", () => {
  it("行動 → 犬が動く → 食べる の順にイベントを返し、相手の手番にして turnCount を1増やす", () => {
    // プレイヤー0が真上に撃つと、自分の列に餌が落ちて、その場で食べる
    const result = step(flat(), { type: "shoot", cannon: 0, aim: { x: 0, y: 1 } });
    if (!result.ok) throw new Error(result.reason);
    expect(result.events.map((e) => e.type)).toEqual(["shot", "ate"]);
    expect(result.state).toMatchObject({ turn: 1, turnCount: 2, foods: [] });
    expect(result.state.dogs[0].fullness).toBe(FOODS.cheese.fullness);
  });

  it("両方の犬が、それぞれ気づいた餌に釣られて動く", () => {
    const state = flat({
      foods: [
        { kind: "cheese", column: 12 },
        { kind: "cheese", column: 18 },
      ],
    });
    const result = step(state, { type: "placeStep", column: 0 });
    if (!result.ok) throw new Error(result.reason);
    expect(result.state.dogs.map((d) => d.column)).toEqual([12, 18]);
    expect(result.state.foods).toEqual([]);
  });

  it("2匹が同じ餌に向かうときは、餌に近い犬が先に食べ、もう1匹は餌のあった列まで進んで止まる", () => {
    // 餌は列14。プレイヤー0（列10）は4マス、プレイヤー1（列16）は2マス離れている
    const state = flat({
      dogs: [
        { back: 100, fullness: 0, legs: 10, cannons: ["cheese"], column: 10 },
        { back: 100, fullness: 0, legs: 4, cannons: ["cheese"], column: 16 },
      ],
      foods: [{ kind: "cheese", column: 14 }],
    });
    const result = step(state, { type: "placeStep", column: 0 });
    if (!result.ok) throw new Error(result.reason);
    const ate = result.events.filter((e) => e.type === "ate");
    expect(ate).toEqual([{ type: "ate", player: 1, food: "cheese", fullness: 5 }]);
    expect(result.events[1]).toMatchObject({ type: "moved", player: 1 });
    expect(result.state.dogs.map((d) => d.column)).toEqual([14, 14]);
  });

  it("同じ距離なら、手番のプレイヤーの犬が先に食べる", () => {
    const state = flat({
      foods: [{ kind: "cheese", column: 15 }],
      dogs: [
        { back: 100, fullness: 0, legs: 7, cannons: ["cheese"], column: 11 },
        { back: 100, fullness: 0, legs: 7, cannons: ["cheese"], column: 19 },
      ],
    });
    for (const turn of [0, 1] as const) {
      const result = step({ ...state, turn }, { type: "placeStep", column: 0 });
      if (!result.ok) throw new Error(result.reason);
      expect(result.events.filter((e) => e.type === "ate")).toEqual([
        { type: "ate", player: turn, food: "cheese", fullness: 5 },
      ]);
    }
  });

  it("決着したら ended を返し、手番と turnCount は変えない", () => {
    const state = flat({ turnCount: TURN_LIMIT });
    const result = step(state, { type: "placeStep", column: 0 });
    if (!result.ok) throw new Error(result.reason);
    expect(result.events.at(-1)).toEqual({ type: "ended", outcome: { kind: "draw" } });
    expect(result.state).toMatchObject({ turn: 0, turnCount: TURN_LIMIT });
  });

  it("15ターン目の終わりにターン上限で決着し、14ターン目の終わりでは決着しない", () => {
    const fourteen = step(flat({ turnCount: TURN_LIMIT - 1 }), { type: "placeStep", column: 0 });
    expect(fourteen.ok && fourteen.state.outcome).toEqual({ kind: "ongoing" });
  });

  it("できないアクションは、状態を変えずに理由を返す", () => {
    const state = flat();
    expect(step(state, { type: "placeStep", column: 10 })).toEqual({ ok: false, reason: "dog" });
    expect(step(state, { type: "shoot", cannon: 5, aim: { x: 0, y: 1 } })).toEqual({
      ok: false,
      reason: "noCannon",
    });
    expect(step(state, { type: "shoot", cannon: 0, aim: { x: 2, y: 0 } })).toEqual({
      ok: false,
      reason: "invalidAim",
    });
    const ended: GameState = { ...state, outcome: { kind: "draw" } };
    expect(step(ended, { type: "placeStep", column: 0 })).toEqual({ ok: false, reason: "ended" });
  });

  it("同じ最初の状態とアクションの列からは、同じ状態とイベントになる", () => {
    const actions: Action[] = [
      { type: "shoot", cannon: 0, aim: { x: 0.5, y: 0.6 } },
      { type: "shoot", cannon: 1, aim: { x: -0.6, y: 0.7 } },
      { type: "placeStep", column: 9 },
      { type: "shoot", cannon: 0, aim: { x: 0.3, y: 0.9 } },
    ];
    expect(run(start(7), actions)).toEqual(run(start(7), actions));
  });

  it("前の状態を変えない", () => {
    const state = flat({ foods: [{ kind: "cheese", column: 12 }] });
    const copy = JSON.parse(JSON.stringify(state));
    step(state, { type: "shoot", cannon: 0, aim: { x: 0.5, y: 0.5 } });
    step(state, { type: "placeStep", column: 0 });
    expect(state).toEqual(copy);
  });
});
