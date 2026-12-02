// 段差を置く。決まりは docs/game-design.md の「段差を置く」にある。

import { MAX_HEIGHT, MAX_STEP_DIFF } from "./params";
import type { GameEvent, GameState } from "./types";

/** 段差を置けない理由 */
export type PlaceStepError =
  /** ステージの外 */
  | "outOfStage"
  /** 犬がいるマス */
  | "dog"
  /** 餌があるマス */
  | "food"
  /** 1段上げると、隣のマスとの高低差が MAX_STEP_DIFF を超える */
  | "tooSteep"
  /** 1段上げると、MAX_HEIGHT を超える */
  | "tooHigh";

export function canPlaceStep(
  state: GameState,
  column: number,
): { readonly ok: true } | { readonly ok: false; readonly reason: PlaceStepError } {
  const height = state.heights[column];
  if (!Number.isInteger(column) || height === undefined) return { ok: false, reason: "outOfStage" };
  if (state.dogs.some((dog) => dog.column === column)) return { ok: false, reason: "dog" };
  if (state.foods.some((food) => food.column === column)) return { ok: false, reason: "food" };

  const raised = height + 1;
  if (raised > MAX_HEIGHT) return { ok: false, reason: "tooHigh" };
  const neighbors = [state.heights[column - 1], state.heights[column + 1]];
  if (neighbors.some((h) => h !== undefined && raised - h > MAX_STEP_DIFF)) {
    return { ok: false, reason: "tooSteep" };
  }
  return { ok: true };
}

/** 段差を1段置く。置けないときは状態を変えずに理由を返す */
export function placeStep(
  state: GameState,
  column: number,
):
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: PlaceStepError } {
  const check = canPlaceStep(state, column);
  if (!check.ok) return check;

  const heights = state.heights.map((h, i) => (i === column ? h + 1 : h));
  const height = heights[column] as number;
  return {
    ok: true,
    state: { ...state, heights },
    events: [{ type: "stepPlaced", column, height }],
  };
}
