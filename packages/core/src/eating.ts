// 餌のある列に着いた犬が食べる。決まりは docs/game-design.md の「食べることの決定」にある。

import { FOODS, FULLNESS_MAX } from "./params";
import type { GameEvent, GameState, PlayerId } from "./types";

/**
 * player の犬が、いる列の餌をすべて食べる。食べた餌は地面から消え、満腹が食べ物の満腹感の分だけ増える
 * （FULLNESS_MAX まで）。餌1つごとに ate を返す。その列に餌がなければ何も起きない
 */
export function eat(
  state: GameState,
  player: PlayerId,
): { readonly state: GameState; readonly events: readonly GameEvent[] } {
  let dog = state.dogs[player];
  const eaten = state.foods.filter((food) => food.column === dog.column);
  if (eaten.length === 0) return { state, events: [] };

  const events: GameEvent[] = [];
  for (const food of eaten) {
    const fullness = Math.min(dog.fullness + FOODS[food.kind].fullness, FULLNESS_MAX);
    dog = { ...dog, fullness };
    events.push({ type: "ate", player, food: food.kind, fullness });
  }

  const dogs: GameState["dogs"] = player === 0 ? [dog, state.dogs[1]] : [state.dogs[0], dog];
  const foods = state.foods.filter((food) => food.column !== dog.column);
  return { state: { ...state, dogs, foods }, events };
}
