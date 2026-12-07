import type { FoodKind } from "@dachs/core";
import type Phaser from "phaser";

export const FOOD_NAMES: Record<FoodKind, string> = {
  jerky: "ジャーキー",
  cheese: "チーズ",
  sweetPotato: "さつまいも",
};

/** 押せる文字のボタン（仮の見た目） */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onPress: () => void,
  selected = false,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, label, {
      fontFamily: "sans-serif",
      fontSize: "26px",
      color: selected ? "#ffffff" : "#2b1d14",
      backgroundColor: selected ? "#c0712f" : "#ffffffcc",
      padding: { x: 16, y: 8 },
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true })
    .on("pointerdown", onPress);
}
