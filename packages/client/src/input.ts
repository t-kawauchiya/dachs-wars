// 画面での操作を、core に渡す値（列の番号、aim）に直す。Phaser に依存しないので、テストできる。
// 外から来た値は、core に渡す前にここで直す（-0 を 0 にそろえる。PR #26 で決めた）。

import type { Point } from "@dachs/core";
import { CELL } from "./layout";

/** この長さ（px）だけ引っ張ると全力（aim の長さ1） */
export const FULL_DRAG = 200;

/** -0 を 0 にそろえる（-0 + 0 は 0 になる） */
function normalizeZero(value: number): number {
  return value + 0;
}

/** 画面の x から列の番号を作る。ステージの外かどうかは core の step が判定する */
export function columnAt(x: number): number {
  return normalizeZero(Math.floor(x / CELL));
}

/**
 * 引っ張り始めた位置から今の位置へのドラッグを、aim に直す。引っ張った向きと反対へ飛ぶ。
 * 長さは FULL_DRAG で1になり、それより長く引いても1にする。画面は下が y のプラスなので、上下を反転する
 */
export function aimFromDrag(start: { x: number; y: number }, end: { x: number; y: number }): Point {
  let x = (start.x - end.x) / FULL_DRAG;
  let y = (end.y - start.y) / FULL_DRAG;
  const length = Math.sqrt(x * x + y * y);
  if (length > 1) {
    x /= length;
    y /= length;
  }
  return { x: normalizeZero(x), y: normalizeZero(y) };
}
