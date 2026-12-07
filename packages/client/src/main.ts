import Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "./config";
import { BuildScene } from "./scenes/BuildScene";
import { GameScene } from "./scenes/GameScene";
import { RotateScene } from "./scenes/RotateScene";
import { TitleScene } from "./scenes/TitleScene";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#9fd3ef",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // RotateScene は最後に置き、いつもほかのシーンの上に重ねる
  scene: [TitleScene, BuildScene, GameScene, RotateScene],
});

// 開発中だけ、画面の確かめのためにブラウザのコンソールから触れるようにする
if (import.meta.env.DEV) Object.assign(window, { game });
