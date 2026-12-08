// 食べ物の飛距離（params.ts の range）が、最初の位置から相手まで届く大きさになっているかを確かめる（#47）

import { describe, expect, it } from "vitest";
import { shoot } from "./ballistics";
import { newGame } from "./game";
import { FOODS, type FoodKind, START_COLUMNS } from "./params";

/** プレイヤー0が最初の位置から全力で撃ったときに、餌が落ちる一番遠い列。ステージの外まで飛ぶなら Infinity */
function farthestLanding(kind: FoodKind): number {
  const result = newGame(1, [
    { legs: 4, cannons: [kind] },
    { legs: 4, cannons: [kind] },
  ]);
  if (!result.ok) throw new Error(result.reason);
  const state = { ...result.state, turn: 0 as const };
  let farthest = Number.NEGATIVE_INFINITY;
  for (let degree = 1; degree < 90; degree++) {
    const angle = (degree * Math.PI) / 180;
    const shot = shoot(state, 0, { x: Math.cos(angle), y: Math.sin(angle) });
    if (!shot.ok) throw new Error(shot.reason);
    const event = shot.events[0];
    if (event?.type !== "shot") throw new Error("shot がない");
    farthest = Math.max(farthest, event.landed ?? Number.POSITIVE_INFINITY);
  }
  return farthest;
}

const [, opponent] = START_COLUMNS;

describe("食べ物の届き方", () => {
  it("ジャーキーは、相手の最初の位置を越えて届く", () => {
    expect(farthestLanding("jerky")).toBeGreaterThan(opponent);
  });

  it("チーズは、相手の最初の位置からにおいの届く列まで届く", () => {
    expect(farthestLanding("cheese")).toBeGreaterThanOrEqual(opponent - FOODS.cheese.scent);
  });

  it("さつまいもは、ステージの真ん中の丘（一番高い列のまとまり）を越える", () => {
    expect(farthestLanding("sweetPotato")).toBeGreaterThanOrEqual(12);
  });

  it("飛ぶ遠さの順は、ジャーキー、チーズ、さつまいも", () => {
    expect(farthestLanding("jerky")).toBeGreaterThan(farthestLanding("cheese"));
    expect(farthestLanding("cheese")).toBeGreaterThan(farthestLanding("sweetPotato"));
  });
});
