// 絵のパーツ（SVG）を、プレイヤーごとの毛の色でテクスチャにする。
// SVG はプレイヤー1の色で描いてあり、プレイヤー2の分は色を差し替えて作る。

import type { PlayerId } from "@dachs/core";

const RAW = import.meta.glob<string>("./assets/parts/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** プレイヤーごとの毛の色。0番目の色で SVG を描いてある */
export const PALETTES = [
  { fur: "#a8602e", dark: "#6e3a17" },
  { fur: "#5c4437", dark: "#33241b" },
] as const;

/** SVG を何倍の大きさで画像にするか。拡大しても、ぼやけないようにする */
export const RESOLUTION = 2;

/** パーツの名前（ファイル名から .svg を除いたもの）と SVG の中身 */
export const PARTS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(RAW).map(([path, svg]) => [path.replace(/^.*\/(.+)\.svg$/, "$1"), svg]),
);

/** テクスチャのキー */
export function partKey(player: PlayerId, name: string): string {
  return `p${player}-${name}`;
}

/** SVG の色をそのプレイヤーの毛の色にし、幅と高さを RESOLUTION 倍にする */
export function partSvg(svg: string, player: PlayerId): string {
  const base = PALETTES[0];
  const palette = PALETTES[player];
  return svg
    .replaceAll(base.fur, palette.fur)
    .replaceAll(base.dark, palette.dark)
    .replace(
      /<svg([^>]*?) width="(\d+)" height="(\d+)"/,
      (_, attrs: string, w: string, h: string) =>
        `<svg${attrs} width="${Number(w) * RESOLUTION}" height="${Number(h) * RESOLUTION}"`,
    );
}

/** 読み込むテクスチャの一覧（キーと、SVG の data URI） */
export function partTextures(): { key: string; uri: string }[] {
  return Object.entries(PARTS).flatMap(([name, svg]) =>
    ([0, 1] as const).map((player) => ({
      key: partKey(player, name),
      // 日本語などが入っても読めるように、base64 ではなく URL エンコードにする
      uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(partSvg(svg, player))}`,
    })),
  );
}
