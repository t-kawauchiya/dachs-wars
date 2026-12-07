// 餌を撃つ。弾道はエンジンの物理に頼らず、ここで計算する（docs/architecture.md）。
// 座標は、横が列、縦が段。上が y のプラス。1コマ（TICK）ずつ位置を進め、重力で下向きの速さを足す。
// 四則演算と Math.sqrt / Math.floor だけを使うので、どの環境でも同じ結果になる。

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
 * 全力（aim の長さ1）の速さは、砲台の高さから平らな地面へ45度に撃つと、ちょうど range 列先に落ちる速さ。
 * 犬には当たらない（通り抜ける）。
 */
function fly(
  heights: readonly number[],
  start: Point,
  aim: Point,
  range: number,
): { path: readonly Point[]; landed: number | null } {
  // 45度で撃ち、CANNON_HEIGHT 段下の地面へ range 先に落ちる速さの2乗は GRAVITY×range²/(range+CANNON_HEIGHT)
  const speed = range * Math.sqrt(GRAVITY / (range + CANNON_HEIGHT));
  let from: Point = start;
  const vx = aim.x * speed;
  let vy = aim.y * speed;
  const path: Point[] = [start];

  // 重力で必ず下に落ちるので、いつかは地面に当たるかステージの外に出る。
  // 1コマで1列より多くは進まない（params.ts の TICK）ので、1コマで通る列は多くて2つ
  for (;;) {
    const to = { x: from.x + vx * TICK, y: from.y + vy * TICK };
    vy -= GRAVITY * TICK;
    const fromColumn = Math.floor(from.x);
    const toColumn = Math.floor(to.x);
    const fromHeight = heights[fromColumn] ?? 0;

    if (toColumn !== fromColumn) {
      // 列の境目で、弾がどの高さにいるか
      const edgeX = Math.max(toColumn, fromColumn);
      const edge = { x: edgeX, y: from.y + ((edgeX - from.x) / (to.x - from.x)) * (to.y - from.y) };
      // 境目に着く前に、今の列の地面に上から当たった
      if (edge.y <= fromHeight) {
        path.push(crossing(from, edge, fromHeight));
        return { path, landed: fromColumn };
      }
      const toHeight = heights[toColumn];
      if (toHeight === undefined) {
        path.push(to);
        return { path, landed: null };
      }
      // 境目で、次の列の地面より低い → 横から段差の壁に当たった。壁の手前の列に落ちる
      if (edge.y <= toHeight) {
        path.push(edge);
        return { path, landed: fromColumn };
      }
    }

    const toHeight = heights[toColumn] ?? 0;
    if (to.y <= toHeight) {
      // 上から地面に当たった。その列に落ちる
      path.push(crossing(from, to, toHeight));
      return { path, landed: toColumn };
    }
    path.push(to);
    from = to;
  }
}

/** from から to へ下がる線が、高さ height を横切る点 */
function crossing(from: Point, to: Point, height: number): Point {
  return { x: from.x + ((height - from.y) / (to.y - from.y)) * (to.x - from.x), y: height };
}
