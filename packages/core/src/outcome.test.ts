import { describe, expect, it } from "vitest";
import { judge, margin } from "./outcome";
import { FULLNESS_MAX, TURN_LIMIT } from "./params";
import type { Dog, GameState } from "./types";

const dog = (back: number, fullness: number): Dog => ({
  back,
  fullness,
  legs: 4,
  cannons: ["jerky"],
  column: 0,
});

const state = (dog0: Dog, dog1: Dog, turnCount = 1): GameState => ({
  heights: Array(20).fill(0),
  dogs: [dog0, dog1],
  foods: [],
  turn: 0,
  turnCount,
  rng: 1,
  outcome: { kind: "ongoing" },
});

describe("judge", () => {
  it("どちらも負けておらず、ターン上限の前なら、決着しない", () => {
    const before = state(dog(50, 50), dog(50, 50), TURN_LIMIT - 1);
    expect(judge(before)).toEqual({ state: before, events: [] });
  });

  it("腰が0になった犬は負け（理由は back）", () => {
    const outcome = { kind: "win", winner: 0, reason: "back" } as const;
    const result = judge(state(dog(10, 0), dog(0, 0)));
    expect(result.state.outcome).toEqual(outcome);
    expect(result.events).toEqual([{ type: "ended", outcome }]);
  });

  it("満腹が FULLNESS_MAX になった犬は寝て負け（理由は full）。slept を返す", () => {
    const outcome = { kind: "win", winner: 1, reason: "full" } as const;
    const result = judge(state(dog(100, FULLNESS_MAX), dog(100, 0)));
    expect(result.state.outcome).toEqual(outcome);
    expect(result.events).toEqual([
      { type: "slept", player: 0 },
      { type: "ended", outcome },
    ]);
  });

  it("腰が0で満腹でもある犬は、腰で負け", () => {
    const result = judge(state(dog(0, FULLNESS_MAX), dog(100, 0)));
    expect(result.state.outcome).toEqual({ kind: "win", winner: 1, reason: "back" });
    expect(result.events.some((e) => e.type === "slept")).toBe(false);
  });

  it("2匹が同じターンに負けたら、引き分け", () => {
    const result = judge(state(dog(0, 0), dog(100, FULLNESS_MAX)));
    expect(result.state.outcome).toEqual({ kind: "draw" });
    expect(result.events).toEqual([
      { type: "slept", player: 1 },
      { type: "ended", outcome: { kind: "draw" } },
    ]);
  });

  it("ターン上限に達したら、負けまでの余裕が大きいほうの勝ち（理由は timeout）", () => {
    // プレイヤー0の余裕は min(80, 100-40)=60、プレイヤー1は min(30, 100-0)=30
    const result = judge(state(dog(80, 40), dog(30, 0), TURN_LIMIT));
    expect(result.state.outcome).toEqual({ kind: "win", winner: 0, reason: "timeout" });
    const reversed = judge(state(dog(30, 0), dog(80, 40), TURN_LIMIT));
    expect(reversed.state.outcome).toEqual({ kind: "win", winner: 1, reason: "timeout" });
  });

  it("ターン上限で余裕が同じなら、引き分け", () => {
    const result = judge(state(dog(60, 0), dog(100, 40), TURN_LIMIT));
    expect(result.state.outcome).toEqual({ kind: "draw" });
    expect(result.events).toEqual([{ type: "ended", outcome: { kind: "draw" } }]);
  });

  it("ターン上限でも、負けた犬がいれば、その理由で決着する", () => {
    const result = judge(state(dog(0, 0), dog(100, 0), TURN_LIMIT));
    expect(result.state.outcome).toEqual({ kind: "win", winner: 1, reason: "back" });
  });

  it("すでに決着していれば、何もしない", () => {
    const ended: GameState = { ...state(dog(0, 0), dog(100, 0)), outcome: { kind: "draw" } };
    expect(judge(ended)).toEqual({ state: ended, events: [] });
  });

  it("前の状態は変えない", () => {
    const before = state(dog(0, 0), dog(100, 0));
    const copy = JSON.parse(JSON.stringify(before));
    judge(before);
    expect(before).toEqual(copy);
  });
});

describe("margin", () => {
  it("腰の残りと、満腹が上限になるまでの残りの小さいほう", () => {
    expect(margin(dog(30, 0))).toBe(30);
    expect(margin(dog(100, 90))).toBe(FULLNESS_MAX - 90);
  });
});
