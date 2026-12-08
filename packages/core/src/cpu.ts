// CPU が手番のアクションを選ぶ。決まりは docs/game-design.md の「CPU の決定」にある。
// core は決定的なので、候補の手を step で実際に試し、結果の状態を比べて選ぶ（1手先まで読む）。

import { step } from "./game";
import { margin } from "./outcome";
import { createRng } from "./rng";
import type { Action, GameState, PlayerId, Point } from "./types";

/** 撃つ向きの候補。整数の組 (dx, dy) を長さ1に直したもの。真横から真上までの、斜めを含む17通り */
const DIRECTIONS: readonly Point[] = (() => {
  const directions: Point[] = [];
  for (let dx = -3; dx <= 3; dx++) {
    for (let dy = 0; dy <= 3; dy++) {
      // 同じ向きを2回入れないように、最大公約数が1の組だけを使う
      if (gcd(Math.abs(dx), dy) !== 1) continue;
      const length = Math.sqrt(dx * dx + dy * dy);
      directions.push({ x: dx / length, y: dy / length });
    }
  }
  return directions;
})();

/** 撃つ強さの候補 */
const POWERS = [0.4, 0.6, 0.8, 1] as const;

/** 勝ちと負けの点数。どんな余裕の差よりも大きい */
const DECIDED = 1_000_000;

/**
 * 手番のプレイヤーのアクションを1つ選ぶ。返すアクションは必ず step が受け付ける。
 * 候補の手をすべて step で試し、勝てる手 → 自分の余裕から相手の余裕を引いた値が大きい手 の順に選ぶ。
 * 同じ点数の手が複数あれば、盤面の餌が相手の犬に近く、自分の犬から遠い手を選ぶ（lure）。ステージの外へ撃つ手は一番後回し。
 * それでも同じ手が複数あれば、状態の乱数で1つ選ぶ。同じ状態からは同じアクションになる。
 * 決着したあとの状態では、受け付けられる手がないので undefined を返す
 */
export function chooseAction(state: GameState): Action | undefined {
  const me = state.turn;
  let best: Action[] = [];
  let bestScore = Number.NEGATIVE_INFINITY;
  let bestLure = Number.NEGATIVE_INFINITY;
  for (const action of candidates(state)) {
    const result = step(state, action);
    if (!result.ok) continue;
    const value = score(result.state, me);
    // ステージの外へ撃つ手は何も起こさないので、余裕の差が同じ手のなかで一番後回しにする
    const wasted = result.events.some((event) => event.type === "shot" && event.landed === null);
    const pull = wasted ? Number.NEGATIVE_INFINITY : lure(result.state, me);
    if (value > bestScore || (value === bestScore && pull > bestLure)) {
      bestScore = value;
      bestLure = pull;
      best = [action];
    } else if (value === bestScore && pull === bestLure) {
      best.push(action);
    }
  }
  if (best.length === 0) return undefined;
  return best[createRng().int(state.rng, 0, best.length - 1).value];
}

function candidates(state: GameState): Action[] {
  const actions: Action[] = state.heights.map((_, column) => ({ type: "placeStep", column }));
  state.dogs[state.turn].cannons.forEach((_, cannon) => {
    for (const direction of DIRECTIONS) {
      for (const power of POWERS) {
        const aim = { x: direction.x * power, y: direction.y * power };
        actions.push({ type: "shoot", cannon, aim });
      }
    }
  });
  return actions;
}

/** me から見た状態の点数 */
function score(state: GameState, me: PlayerId): number {
  const { outcome } = state;
  if (outcome.kind === "win") return outcome.winner === me ? DECIDED : -DECIDED;
  if (outcome.kind === "draw") return 0;
  return margin(state.dogs[me]) - margin(state.dogs[me === 0 ? 1 : 0]);
}

/**
 * 盤面の餌が、相手の犬をどれだけ自分の犬より強く引きつけるか。
 * 餌ごとに「自分の犬までの距離 − 相手の犬までの距離」を足す。大きいほど、餌が相手に近く自分から遠い。
 * 余裕の差が同じ手を比べるのに使う。これがないと、どの手も同じ点数の局面で、自分の後ろへ撃つ手を選んでしまう
 */
function lure(state: GameState, me: PlayerId): number {
  const mine = state.dogs[me].column;
  const theirs = state.dogs[me === 0 ? 1 : 0].column;
  let total = 0;
  for (const food of state.foods) {
    total += Math.abs(food.column - mine) - Math.abs(food.column - theirs);
  }
  return total;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
