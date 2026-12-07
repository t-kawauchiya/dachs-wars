import Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../config";

// タイトル画面。タップで試合を始める
export class TitleScene extends Phaser.Scene {
  constructor() {
    super("title");
  }

  create(): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 60, GAME_WIDTH, 120, 0x4f9a4a);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, "腰がいのち ダックス大戦", {
        fontFamily: "sans-serif",
        fontSize: "64px",
        color: "#2b1d14",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 40, "タップしてはじめる", {
        fontFamily: "sans-serif",
        fontSize: "28px",
        color: "#6e3a17",
      })
      .setOrigin(0.5);
    this.input.once("pointerdown", () => this.scene.start("game"));
  }
}
