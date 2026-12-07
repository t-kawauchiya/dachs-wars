import { BACK_MAX, type Dog, FULLNESS_MAX, TURN_LIMIT } from "@dachs/core";
import { describe, expect, it } from "vitest";
import { resultOf } from "./result";

const dog = (change: Partial<Dog> = {}): Dog => ({
  back: BACK_MAX,
  fullness: 0,
  legs: 4,
  cannons: ["cheese"],
  column: 0,
  ...change,
});
const names = ["あなた", "CPU"] as const;

describe("resultOf", () => {
  it("腰で負けたら、整体院へ行く", () => {
    const result = resultOf(
      { kind: "win", winner: 0, reason: "back" },
      [dog(), dog({ back: 0 })],
      names,
    );
    expect(result.winner).toBe(0);
    expect(result.title).toBe("あなたの勝ち！");
    expect(result.losses).toEqual([{ player: 1, reason: "back" }]);
    expect(result.details[0]).toContain("整体院");
  });

  it("満腹で負けたら、寝る", () => {
    const result = resultOf(
      { kind: "win", winner: 1, reason: "full" },
      [dog({ fullness: FULLNESS_MAX }), dog()],
      names,
    );
    expect(result.title).toBe("CPUの勝ち！");
    expect(result.losses).toEqual([{ player: 0, reason: "full" }]);
    expect(result.details[0]).toContain("寝て");
  });

  it("ターン上限なら、そのことと、それぞれの負けまでの余裕を出す", () => {
    const result = resultOf(
      { kind: "win", winner: 0, reason: "timeout" },
      [dog({ back: 80, fullness: 10 }), dog({ back: 50 })],
      names,
    );
    expect(result.losses).toEqual([]);
    expect(result.details).toEqual([
      `${TURN_LIMIT}ターンたっても決着しなかった`,
      "負けまでの余裕　あなた 80　CPU 50",
    ]);
  });

  it("2匹とも負けた引き分けでは、それぞれの負け方を出す", () => {
    const result = resultOf(
      { kind: "draw" },
      [dog({ back: 0 }), dog({ fullness: FULLNESS_MAX })],
      names,
    );
    expect(result.winner).toBeUndefined();
    expect(result.title).toBe("引き分け");
    expect(result.losses).toEqual([
      { player: 0, reason: "back" },
      { player: 1, reason: "full" },
    ]);
  });

  it("ターン上限の引き分けでは、余裕が同じことがわかる", () => {
    const result = resultOf({ kind: "draw" }, [dog({ back: 60 }), dog({ back: 60 })], names);
    expect(result.title).toBe("引き分け");
    expect(result.details[1]).toBe("負けまでの余裕　あなた 60　CPU 60");
  });
});
