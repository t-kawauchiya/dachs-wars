import { COLUMNS } from "@dachs/core";
import { describe, expect, it } from "vitest";
import { GAME_WIDTH } from "./config";
import { CELL, columnCenterX, GROUND_Y, groundTopY, toScreen } from "./layout";

describe("layout", () => {
  it("ステージの列が、画面の横幅にちょうど収まる", () => {
    expect(CELL * COLUMNS).toBe(GAME_WIDTH);
  });

  it("core の座標は、上が y のプラスで、列の幅と1段の高さが同じ", () => {
    expect(toScreen({ x: 0, y: 0 })).toEqual({ x: 0, y: GROUND_Y });
    expect(toScreen({ x: 2, y: 3 })).toEqual({ x: 2 * CELL, y: GROUND_Y - 3 * CELL });
  });

  it("列の真ん中と、地面の上面", () => {
    expect(columnCenterX(0)).toBe(CELL / 2);
    expect(columnCenterX(COLUMNS - 1)).toBe(GAME_WIDTH - CELL / 2);
    expect(groundTopY(0)).toBe(GROUND_Y);
    expect(groundTopY(2)).toBe(GROUND_Y - 2 * CELL);
  });
});
