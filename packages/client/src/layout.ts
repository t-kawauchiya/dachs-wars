// core の座標（横が列、縦が段、上が y のプラス）と、画面の位置（左上が原点、下が y のプラス）を行き来する。
// 列の幅と1段の高さは同じ長さ（docs/architecture.md）。Phaser に依存しないので、テストできる。

import { COLUMNS, type Point } from "@dachs/core";
import { GAME_HEIGHT, GAME_WIDTH } from "./config";

/** 1列の幅と、1段の高さ（px） */
export const CELL = GAME_WIDTH / COLUMNS;

/** 高さ0の地面の、画面での y */
export const GROUND_Y = GAME_HEIGHT - 96;

/** core の座標を画面の位置に直す */
export function toScreen(point: Point): { x: number; y: number } {
  return { x: point.x * CELL, y: GROUND_Y - point.y * CELL };
}

/** 列の真ん中の、画面での x */
export function columnCenterX(column: number): number {
  return (column + 0.5) * CELL;
}

/** 高さ height の地面の上面の、画面での y */
export function groundTopY(height: number): number {
  return GROUND_Y - height * CELL;
}
