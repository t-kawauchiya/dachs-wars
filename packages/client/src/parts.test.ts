import { describe, expect, it } from "vitest";
import { PALETTES, PARTS, partKey, partSvg, partTextures, RESOLUTION } from "./parts";

describe("PARTS", () => {
  it("Issue #39 のパーツがそろっている", () => {
    const names = [
      "body",
      "head-normal",
      "head-pain",
      "head-eat",
      "head-sleep",
      "head-happy",
      "tail",
      "leg",
      "mech-leg",
      "cannon",
      "food-jerky",
      "food-cheese",
      "food-sweetPotato",
    ];
    expect(Object.keys(PARTS).sort()).toEqual(names.sort());
  });
});

describe("partSvg", () => {
  const svg =
    '<svg xmlns="x" width="10" height="20"><rect fill="#a8602e"/><rect fill="#6e3a17"/></svg>';

  it("プレイヤー1はそのままの色で、幅と高さだけを RESOLUTION 倍にする", () => {
    expect(partSvg(svg, 0)).toBe(
      `<svg xmlns="x" width="${10 * RESOLUTION}" height="${20 * RESOLUTION}"><rect fill="#a8602e"/><rect fill="#6e3a17"/></svg>`,
    );
  });

  it("プレイヤー2は毛の色を差し替える", () => {
    const result = partSvg(svg, 1);
    expect(result).toContain(PALETTES[1].fur);
    expect(result).toContain(PALETTES[1].dark);
    expect(result).not.toContain(PALETTES[0].fur);
  });
});

describe("partTextures", () => {
  it("パーツごとに、プレイヤー2人分のテクスチャを作る", () => {
    const textures = partTextures();
    expect(textures).toHaveLength(Object.keys(PARTS).length * 2);
    expect(textures.map((t) => t.key)).toContain(partKey(1, "body"));
    expect(textures.every((t) => t.uri.startsWith("data:image/svg+xml;charset=utf-8,"))).toBe(true);
  });
});
