import Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../config";
import { isPortrait } from "../orientation";

/**
 * 縦持ちのときに「横にしてね」を出すシーン。ほかのシーンの上に重ね、そのあいだはほかのシーンを止める。
 * 横に戻すと、止めたシーンをそのまま続ける
 */
export class RotateScene extends Phaser.Scene {
  /** 縦になったときに止めたシーン。横に戻したら、これだけを動かす */
  private paused: string[] = [];

  constructor() {
    super({ key: "rotate", active: true });
  }

  create(): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x2b1d14);
    // 横にした端末の絵（仮の図形）
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 140, 220, 120, 0x9fd3ef)
      .setStrokeStyle(10, 0xffffff);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 80, "横にしてね", {
        fontFamily: "sans-serif",
        fontSize: "160px",
        color: "#ffffff",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.scene.setVisible(false);

    const check = () => this.sync();
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    check();
  }

  private sync(): void {
    const portrait = isPortrait(window.innerWidth, window.innerHeight);
    const showing = this.scene.isVisible();
    if (portrait && !showing) {
      this.paused = this.scene.manager
        .getScenes(true)
        .map((scene) => scene.scene.key)
        .filter((key) => key !== "rotate");
      for (const key of this.paused) this.scene.pause(key);
      this.scene.setVisible(true);
      this.scene.bringToTop();
    } else if (!portrait && showing) {
      this.scene.setVisible(false);
      for (const key of this.paused) this.scene.resume(key);
      this.paused = [];
    }
  }
}
