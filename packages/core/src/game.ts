// 試合を始め、1ターンずつ進める。決まりは docs/game-design.md の「1ターンの流れ」と「試合の進め方の決定」にある。

import { type ShootError, shoot } from "./ballistics";
import { eat } from "./eating";
import { moveDog, targetFood } from "./movement";
import { judge } from "./outcome";
import { BACK_MAX, LEGS, STAGE_HEIGHTS, START_COLUMNS } from "./params";
import { createRng } from "./rng";
import { type PlaceStepError, placeStep } from "./terrain";
import type { Action, Cannons, GameEvent, GameState, PlayerId } from "./types";

/** 試合前の組み立て。足の本数と、砲台に積む食べ物 */
export type Build = { readonly legs: number; readonly cannons: Cannons };

/**
 * 最初の状態を作る。先攻は seed から決まる。足の本数が LEGS の範囲の外（または整数でない）の
 * プレイヤーがいれば、状態を作らずにそのプレイヤーを返す
 */
export function newGame(
  seed: number,
  builds: readonly [Build, Build],
):
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly reason: "invalidLegs"; readonly player: PlayerId } {
  for (const player of [0, 1] as const) {
    const { legs } = builds[player];
    if (!Number.isInteger(legs) || legs < LEGS.min || legs > LEGS.max) {
      return { ok: false, reason: "invalidLegs", player };
    }
  }

  const first = createRng().int(seed, 0, 1);
  const dog = (player: PlayerId) => ({
    back: BACK_MAX,
    fullness: 0,
    legs: builds[player].legs,
    cannons: builds[player].cannons,
    column: START_COLUMNS[player],
  });
  return {
    ok: true,
    state: {
      heights: STAGE_HEIGHTS,
      dogs: [dog(0), dog(1)],
      foods: [],
      turn: first.value === 0 ? 0 : 1,
      turnCount: 1,
      rng: first.state,
      outcome: { kind: "ongoing" },
    },
  };
}

/** できないアクションの理由。ended は決着したあとの行動 */
export type StepError = PlaceStepError | ShootError | "ended";

/**
 * 1ターンを進める。手番のプレイヤーの行動 → 両方の犬が餌に釣られて動き、着いたら食べる → 決着の判定 →
 * 決着していなければ相手の手番にして、turnCount を1増やす。できないアクションなら状態を変えずに理由を返す
 */
export function step(
  state: GameState,
  action: Action,
):
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: StepError } {
  if (state.outcome.kind !== "ongoing") return { ok: false, reason: "ended" };

  const acted =
    action.type === "shoot"
      ? shoot(state, action.cannon, action.aim)
      : placeStep(state, action.column);
  if (!acted.ok) return acted;

  let current = acted.state;
  const events: GameEvent[] = [...acted.events];
  for (const { player, food } of movingOrder(current)) {
    const moved = moveDog(current, player, food);
    const eaten = eat(moved.state, player);
    current = eaten.state;
    events.push(...moved.events, ...eaten.events);
  }

  const judged = judge(current);
  events.push(...judged.events);
  if (judged.state.outcome.kind !== "ongoing") return { ok: true, state: judged.state, events };
  return {
    ok: true,
    state: { ...judged.state, turn: other(state.turn), turnCount: state.turnCount + 1 },
    events,
  };
}

/**
 * 犬が動く順番と、それぞれが向かう餌。向かう餌は動き始める前に決める。
 * 餌に近いほうの犬が先に動き、同じ距離（または2匹とも餌がない）なら手番のプレイヤーの犬が先
 */
function movingOrder(state: GameState) {
  const entry = (player: PlayerId) => {
    const food = targetFood(state, player);
    const distance =
      food === undefined
        ? Number.POSITIVE_INFINITY
        : Math.abs(food.column - state.dogs[player].column);
    return { player, food, distance };
  };
  const turnDog = entry(state.turn);
  const otherDog = entry(other(state.turn));
  return otherDog.distance < turnDog.distance ? [otherDog, turnDog] : [turnDog, otherDog];
}

function other(player: PlayerId): PlayerId {
  return player === 0 ? 1 : 0;
}
