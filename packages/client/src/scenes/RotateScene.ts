import Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../config";
import { isPortrait } from "../orientation";

/**
 * 縦持ちのときに「横にしてね」を出すシーン。ほかのシーンの上に重ね、そのあいだはほかのシーンを止める。
 * 横に戻すと、止めたシーンをそのまま続ける
 */
export class RotateScene extends Phaser.Scene {
  /** 縦になったときに止めたシーン。横に戻したら、これだけを動かす */
  private paused = new Set<string>();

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
  }

  /**
   * 毎フレーム縦横を確かめる。止める・動かすは、Phaser の待ち行列を通さずにその場で行う。
   * 待ち行列を通すと、同じフレームのシーンの切り替えと前後して、止まらないシーンや、閉じたシーンの復活が起きるため
   */
  override update(): void {
    const portrait = isPortrait(window.innerWidth, window.innerHeight);
    if (portrait) {
      // 縦のあいだに始まったシーンも、ここで止める
      for (const scene of this.scene.manager.getScenes(true)) {
        if (scene === this) continue;
        scene.sys.pause();
        this.paused.add(scene.scene.key);
      }
      if (!this.scene.isVisible()) {
        this.scene.setVisible(true);
        this.scene.bringToTop();
      }
    } else if (this.scene.isVisible()) {
      this.scene.setVisible(false);
      for (const key of this.paused) {
        const scene = this.scene.manager.getScene(key);
        // 止めたあとに閉じたシーンは、動かさない
        if (scene?.sys.isPaused()) scene.sys.resume();
      }
      this.paused.clear();
    }
  }
}
