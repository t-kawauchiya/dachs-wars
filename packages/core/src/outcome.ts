// 決着を判定する。決まりは docs/game-design.md の「決着しないとき」と「決着の判定の決定」にある。

import { FULLNESS_MAX, TURN_LIMIT } from "./params";
import type { Dog, GameEvent, GameState, Outcome, PlayerId } from "./types";

const PLAYERS = [0, 1] as const;

/** 負けた理由。腰が0なら back、満腹が FULLNESS_MAX なら full。両方なら back。負けていなければ undefined */
function lossReason(dog: Dog): "back" | "full" | undefined {
  if (dog.back <= 0) return "back";
  if (dog.fullness >= FULLNESS_MAX) return "full";
  return undefined;
}

/** 負けまでの余裕。腰の残りと、満腹が FULLNESS_MAX になるまでの残りの小さいほう */
export function margin(dog: Dog): number {
  return Math.min(dog.back, FULLNESS_MAX - dog.fullness);
}

/**
 * ターンの終わりに決着を判定する。満腹で負けた犬ごとに slept を返し、決着したら outcome を変えて ended を返す。
 * 2匹とも負けたら引き分け。どちらも負けておらず、turnCount が TURN_LIMIT に達していたら、
 * 負けまでの余裕が大きいほうの勝ち。同じなら引き分け。すでに決着していれば何もしない
 */
export function judge(state: GameState): {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
} {
  if (state.outcome.kind !== "ongoing") return { state, events: [] };

  const events: GameEvent[] = [];
  const losers: { player: PlayerId; reason: "back" | "full" }[] = [];
  for (const player of PLAYERS) {
    const reason = lossReason(state.dogs[player]);
    if (reason === undefined) continue;
    losers.push({ player, reason });
    if (reason === "full") events.push({ type: "slept", player });
  }

  const outcome = decide(state, losers);
  if (outcome === undefined) return { state, events };
  events.push({ type: "ended", outcome });
  return { state: { ...state, outcome }, events };
}

function decide(
  state: GameState,
  losers: readonly { player: PlayerId; reason: "back" | "full" }[],
): Outcome | undefined {
  const [first] = losers;
  if (losers.length === 2) return { kind: "draw" };
  if (first !== undefined) {
    return { kind: "win", winner: first.player === 0 ? 1 : 0, reason: first.reason };
  }
  if (state.turnCount < TURN_LIMIT) return undefined;

  const [m0, m1] = [margin(state.dogs[0]), margin(state.dogs[1])];
  if (m0 === m1) return { kind: "draw" };
  return { kind: "win", winner: m0 > m1 ? 0 : 1, reason: "timeout" };
}
