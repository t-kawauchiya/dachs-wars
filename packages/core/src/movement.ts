// 犬が餌に釣られて動き、段差で腰を痛める。決まりは docs/game-design.md の「犬の移動と腰のダメージの決定」にある。

import {
  BASE_WEIGHT,
  CANNON_WEIGHT,
  CLIMB_DAMAGE,
  FOODS,
  FULLNESS_PER_WEIGHT,
  LEGS,
  LEGS_PER_EXTRA_MOVE,
} from "./params";
import type { Dog, Food, GameEvent, GameState, PlayerId } from "./types";

/**
 * 犬が向かう餌。においが届く餌（距離が scent 以内）のうち、いちばん近いもの。
 * 同じ距離なら食いつきの強いもの、それも同じなら先に落ちたもの。気づいた餌がなければ undefined
 */
export function targetFood(state: GameState, player: PlayerId): Food | undefined {
  const { column } = state.dogs[player];
  let best: Food | undefined;
  for (const food of state.foods) {
    const distance = Math.abs(food.column - column);
    if (distance > FOODS[food.kind].scent) continue;
    if (best === undefined) {
      best = food;
      continue;
    }
    const bestDistance = Math.abs(best.column - column);
    if (
      distance < bestDistance ||
      (distance === bestDistance && FOODS[food.kind].bite > FOODS[best.kind].bite)
    ) {
      best = food;
    }
  }
  return best;
}

/** 1ターンに進むマス数。餌の食いつき ＋ 足による補正 */
export function moveDistance(dog: Dog, food: Food): number {
  return FOODS[food.kind].bite + Math.floor((dog.legs - LEGS.min) / LEGS_PER_EXTRA_MOVE);
}

/** 体重。基本 ＋ 砲台 ＋ 食べた量 */
export function weight(dog: Dog): number {
  return (
    BASE_WEIGHT +
    dog.cannons.length * CANNON_WEIGHT +
    Math.floor(dog.fullness / FULLNESS_PER_WEIGHT)
  );
}

/**
 * 高さ from の列から高さ to の列へ1マス進んだときの腰のダメージ。
 * 登りは1段ごとに 体重 × CLIMB_DAMAGE ÷ 足の本数（切り捨て）。降りはその半分（切り捨て）。平らなら0
 */
export function stepDamage(dog: Dog, from: number, to: number): number {
  const perStep = Math.floor((weight(dog) * CLIMB_DAMAGE) / dog.legs);
  if (to > from) return (to - from) * perStep;
  return Math.floor(((from - to) * perStep) / 2);
}

/**
 * player の犬を、気づいた餌に向かって動かす。1マス進むごとに moved を返し、腰にダメージがあれば
 * backDamaged を続けて返す。餌を通り越さない。腰が0になったら、そこで止まる。気づいた餌がなければ動かない。
 * food を渡すと、気づいた餌を探さずにその餌へ向かう（その餌がもう食べられていても、その列へ向かう）
 */
export function moveDog(
  state: GameState,
  player: PlayerId,
  food: Food | undefined = targetFood(state, player),
): { readonly state: GameState; readonly events: readonly GameEvent[] } {
  if (food === undefined) return { state, events: [] };

  let dog = state.dogs[player];
  const events: GameEvent[] = [];
  const direction = Math.sign(food.column - dog.column);
  let steps = Math.min(moveDistance(dog, food), Math.abs(food.column - dog.column));

  while (steps > 0 && dog.back > 0) {
    const from = dog.column;
    const to = from + direction;
    const amount = Math.min(
      stepDamage(dog, state.heights[from] ?? 0, state.heights[to] ?? 0),
      dog.back,
    );
    dog = { ...dog, column: to, back: dog.back - amount };
    events.push({ type: "moved", player, from, to });
    if (amount > 0) events.push({ type: "backDamaged", player, amount, back: dog.back });
    steps--;
  }

  const dogs: GameState["dogs"] = player === 0 ? [dog, state.dogs[1]] : [state.dogs[0], dog];
  return { state: { ...state, dogs }, events };
}
