import { describe, expect, it } from "vitest";
import { shoot } from "./ballistics";
import { FOODS, type FoodKind } from "./params";
import type { Dog, GameState } from "./types";

const dog = (column: number, food: FoodKind = "jerky"): Dog => ({
  back: 100,
  fullness: 0,
  legs: 4,
  cannons: [food],
  column,
});

/** 40列の平らな地面。手番はプレイヤー0で、犬は列0と列39 */
const flat = (
  food: FoodKind = "jerky",
  heights: readonly number[] = Array(40).fill(0),
): GameState => ({
  heights,
  dogs: [dog(0, food), dog(39)],
  foods: [],
  turn: 0,
  turnCount: 1,
  rng: 1,
  outcome: { kind: "ongoing" },
});

/** 撃って、落ちた列を返す */
const landedOf = (state: GameState, aim: { x: number; y: number }) => {
  const result = shoot(state, 0, aim);
  if (!result.ok) throw new Error(result.reason);
  const event = result.events[0];
  if (event?.type !== "shot") throw new Error("shot イベントがない");
  return event.landed;
};

const AIM_45 = { x: Math.SQRT1_2, y: Math.SQRT1_2 };

describe("shoot", () => {
  it("同じ aim なら、ジャーキー、チーズ、さつまいもの順に遠くへ飛ぶ", () => {
    const jerky = landedOf(flat("jerky"), AIM_45) ?? 0;
    const cheese = landedOf(flat("cheese"), AIM_45) ?? 0;
    const sweetPotato = landedOf(flat("sweetPotato"), AIM_45) ?? 0;
    expect(jerky).toBeGreaterThan(cheese);
    expect(cheese).toBeGreaterThan(sweetPotato);
  });

  it("平らな地面で全力45度に撃つと、ちょうど飛距離の列に落ちる", () => {
    for (const food of ["jerky", "cheese", "sweetPotato"] as const) {
      // 列0の真ん中から撃つので、range 列先の真ん中あたりに落ちる
      expect(landedOf(flat(food), AIM_45)).toBe(FOODS[food].range);
    }
  });

  it("全力で撃っても、軌道の点は1コマで1列より多く離れない（壁をすり抜けないため）", () => {
    for (const food of ["jerky", "cheese", "sweetPotato"] as const) {
      const result = shoot(flat(food), 0, { x: 1, y: 0 });
      if (!result.ok || result.events[0]?.type !== "shot") throw new Error("撃てなかった");
      const path = result.events[0].path;
      path.slice(1).forEach((point, i) => {
        expect(Math.abs(point.x - (path[i]?.x ?? 0))).toBeLessThan(1);
      });
    }
  });

  it("上から地面に当たったら、その列に落ちる", () => {
    // 列5から先は高さ2の台
    const heights = Array.from({ length: 40 }, (_, i) => (i < 5 ? 0 : 2));
    const result = shoot(flat("cheese", heights), 0, { x: 0.6, y: 0.8 });
    if (!result.ok) throw new Error(result.reason);
    const event = result.events[0];
    if (event?.type !== "shot") throw new Error("shot イベントがない");
    const last = event.path.at(-1);
    // 台の上に落ち、軌道の最後の点は、落ちた列の台の上面にある
    expect(event.landed).toBeGreaterThanOrEqual(5);
    expect(last?.y).toBe(2);
    expect(Math.floor(last?.x ?? 0)).toBe(event.landed);
  });

  it("横から段差の壁に当たったら、壁の手前の列に落ちる", () => {
    // 列5だけが高さ6の壁。真横に撃つ
    const heights = Array.from({ length: 40 }, (_, i) => (i === 5 ? 6 : 0));
    expect(landedOf(flat("jerky", heights), { x: 1, y: 0 })).toBe(4);
  });

  it("段差の角をかすめて下がる弾は、その段差の上に落ちる", () => {
    // 1コマの間に、段差の列の地面より下を通ってから隣の低い列へ出る撃ち方。
    // ジャーキーの飛距離（params.ts）に合わせて探した値なので、飛距離を変えたら探し直す
    const cases = [
      { column: 5, height: 1, aim: { x: 0.9874538006263012, y: 0.15790817467336188 } },
      { column: 8, height: 2, aim: { x: 0.9266795823148654, y: 0.3758523004063519 } },
    ];
    for (const { column, height, aim } of cases) {
      const heights = Array.from({ length: 40 }, (_, i) => (i === column ? height : 0));
      const result = shoot(flat("jerky", heights), 0, aim);
      if (!result.ok || result.events[0]?.type !== "shot") throw new Error("撃てなかった");
      expect(result.events[0].landed).toBe(column);
      expect(result.events[0].path.at(-1)?.y).toBe(height);
    }
  });

  it("犬には当たらず、通り抜ける", () => {
    const state = flat("jerky");
    const withDog = { ...state, dogs: [dog(0), dog(8)] as const };
    expect(landedOf(withDog, AIM_45)).toBe(landedOf(state, AIM_45));
    expect(landedOf(withDog, AIM_45)).toBeGreaterThan(8);
  });

  it("高い所にいる犬は、足元の高さに砲台の高さを足した所から撃つ", () => {
    // 列0だけが高さ3
    const heights = Array.from({ length: 40 }, (_, i) => (i === 0 ? 3 : 0));
    const result = shoot(flat("jerky", heights), 0, { x: 1, y: 0 });
    if (!result.ok) throw new Error(result.reason);
    const event = result.events[0];
    expect(event?.type === "shot" && event.path[0]).toEqual({ x: 0.5, y: 4 });
    // 高い所から撃つほうが、平らな地面から撃つより遠くまで飛ぶ
    const fromFlat = landedOf(flat("jerky"), { x: 1, y: 0 }) ?? 0;
    expect(event?.type === "shot" && event.landed).toBeGreaterThan(fromFlat);
  });

  it("aim が (0, 0) なら、自分の列に落ちる", () => {
    expect(landedOf(flat(), { x: 0, y: 0 })).toBe(0);
  });

  it("落ちた列に餌が増え、shot イベントを返す", () => {
    const result = shoot(flat("cheese"), 0, AIM_45);
    if (!result.ok) throw new Error(result.reason);
    const event = result.events[0];
    if (event?.type !== "shot") throw new Error("shot イベントがない");
    expect(event.player).toBe(0);
    expect(event.food).toBe("cheese");
    expect(event.path.length).toBeGreaterThan(1);
    expect(result.state.foods).toEqual([{ kind: "cheese", column: event.landed }]);
  });

  it("ステージの外に出たら、landed は null で、餌は増えない", () => {
    // 列0から左へ撃つ
    const result = shoot(flat(), 0, { x: -Math.SQRT1_2, y: Math.SQRT1_2 });
    if (!result.ok) throw new Error(result.reason);
    const event = result.events[0];
    expect(event?.type === "shot" && event.landed).toBe(null);
    expect(result.state.foods).toEqual([]);
  });

  it("同じ入力からは、軌道の点まで同じ結果になる", () => {
    expect(shoot(flat(), 0, { x: 0.3, y: 0.9 })).toEqual(shoot(flat(), 0, { x: 0.3, y: 0.9 }));
  });

  it("ない砲台からは撃てない", () => {
    for (const cannon of [1, -1, 0.5]) {
      expect(shoot(flat(), cannon, AIM_45)).toEqual({ ok: false, reason: "noCannon" });
    }
  });

  it("長さ1ちょうどの aim は、計算の誤差があっても受け付ける", () => {
    // Math.SQRT1_2 の2乗を2つ足すと 1.0000000000000002 になる
    expect(shoot(flat(), 0, AIM_45).ok).toBe(true);
  });

  it("長さが1を超える aim や、数でない aim は受け付けない", () => {
    for (const aim of [
      { x: 1, y: 0.01 },
      { x: Number.NaN, y: 0 },
      { x: 0, y: Number.POSITIVE_INFINITY },
    ]) {
      expect(shoot(flat(), 0, aim)).toEqual({ ok: false, reason: "invalidAim" });
    }
  });

  it("前の状態は変えない", () => {
    const state = flat();
    const before = JSON.parse(JSON.stringify(state));
    shoot(state, 0, AIM_45);
    expect(state).toEqual(before);
  });
});
