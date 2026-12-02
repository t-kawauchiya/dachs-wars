// 餌を撃つ。弾道はエンジンの物理に頼らず、ここで計算する（docs/architecture.md）。
// 座標は、横が列、縦が段。上が y のプラス。1コマ（TICK）ずつ位置を進め、重力で下向きの速さを足す。
// 足し算、かけ算と Math.sqrt / Math.floor だけを使うので、どの環境でも同じ結果になる。

import { CANNON_HEIGHT, FOODS, GRAVITY, TICK } from "./params";
import type { GameEvent, GameState, Point } from "./types";

/** 撃てない理由 */
export type ShootError =
  /** 手番の犬に、その番号の砲台がない */
  | "noCannon"
  /** aim の長さが1を超えている（計算の誤差の分は許す）、または数でない値が入っている */
  | "invalidAim";

/**
 * aim の長さの2乗の上限。長さ1に直した aim でも、計算の誤差で2乗が 1.0000000000000002 になることがある
 * （たとえば x と y がどちらも Math.SQRT1_2）。その分だけ1より少し大きくする
 */
const MAX_AIM_SQUARED = 1 + 1e-9;

/** 手番の犬の cannon 門目の砲台から、aim の向きと強さで餌を撃つ */
export function shoot(
  state: GameState,
  cannon: number,
  aim: Point,
):
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: ShootError } {
  const player = state.turn;
  const dog = state.dogs[player];
  const food = dog.cannons[cannon];
  if (food === undefined) return { ok: false, reason: "noCannon" };
  if (
    !Number.isFinite(aim.x) ||
    !Number.isFinite(aim.y) ||
    aim.x * aim.x + aim.y * aim.y > MAX_AIM_SQUARED
  ) {
    return { ok: false, reason: "invalidAim" };
  }

  const ground = state.heights[dog.column] ?? 0;
  const start = { x: dog.column + 0.5, y: ground + CANNON_HEIGHT };
  const { path, landed } = fly(state.heights, start, aim, FOODS[food].range);
  const foods = landed === null ? state.foods : [...state.foods, { kind: food, column: landed }];
  return {
    ok: true,
    state: { ...state, foods },
    events: [{ type: "shot", player, food, path, landed }],
  };
}

/**
 * start から aim で弾を飛ばし、軌道と落ちた列を返す。ステージの外に出たら landed は null。
 * 全力（aim の長さ1）の速さは、平らな地面で45度に撃つと range 列先に落ちる速さ。
 * 犬には当たらない（通り抜ける）。
 */
function fly(
  heights: readonly number[],
  start: Point,
  aim: Point,
  range: number,
): { path: readonly Point[]; landed: number | null } {
  const speed = Math.sqrt(range * GRAVITY);
  let x = start.x;
  let y = start.y;
  const vx = aim.x * speed;
  let vy = aim.y * speed;
  const path: Point[] = [{ x, y }];

  // 重力で必ず下に落ちるので、いつかは地面に当たるかステージの外に出る
  for (;;) {
    const prevColumn = Math.floor(x);
    const prevY = y;
    x += vx * TICK;
    y += vy * TICK;
    vy -= GRAVITY * TICK;

    const column = Math.floor(x);
    const height = heights[column];
    if (height === undefined) {
      path.push({ x, y });
      return { path, landed: null };
    }
    if (y > height) {
      path.push({ x, y });
      continue;
    }

    // 前のコマで、この列の地面より低い位置にいた → 横から段差の壁に当たった。壁の手前の列に落ちる
    if (column !== prevColumn && prevY <= height) {
      const wallX = column > prevColumn ? column : column + 1;
      path.push({ x: wallX, y });
      return { path, landed: prevColumn };
    }
    // 上から地面に当たった。その列に落ちる
    path.push({ x, y: height });
    return { path, landed: column };
  }
}
