import Phaser from "phaser";
import type { Mode } from "../build";
import { GAME_HEIGHT, GAME_WIDTH } from "../config";
import { button } from "../ui";

// タイトル画面。CPU 戦か2人対戦かを選んで、組み立て画面へ進む
export class TitleScene extends Phaser.Scene {
  constructor() {
    super("title");
  }

  create(): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 60, GAME_WIDTH, 120, 0x4f9a4a);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 100, "腰がいのち ダックス大戦", {
        fontFamily: "sans-serif",
        fontSize: "64px",
        color: "#2b1d14",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    const start = (mode: Mode) => this.scene.start("build", { mode });
    button(this, GAME_WIDTH / 2 - 160, GAME_HEIGHT / 2 + 40, "CPU と対戦", () => start("cpu"));
    button(this, GAME_WIDTH / 2 + 160, GAME_HEIGHT / 2 + 40, "2人で対戦", () => start("pvp"));
  }
}
