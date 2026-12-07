import { type Dog, type FoodKind, type GameState, newGame, TURN_LIMIT } from "@dachs/core";
import Phaser from "phaser";
import { GAME_WIDTH } from "../config";
import { CELL, columnCenterX, GROUND_Y, groundTopY } from "../layout";

/** 餌の色（仮の図形） */
const FOOD_COLORS: Record<FoodKind, number> = {
  jerky: 0x8b3a1a,
  cheese: 0xf2c94c,
  sweetPotato: 0x9b51e0,
};

const DOG_COLORS = [0xc0712f, 0x6b4226] as const;
const PLAYER_NAMES = ["プレイヤー1", "プレイヤー2"] as const;

/** 試合の画面。状態を受け取って描き直すだけで、状態の中身は変えない */
export class GameScene extends Phaser.Scene {
  private state!: GameState;
  private graphics!: Phaser.GameObjects.Graphics;
  private texts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super("game");
  }

  create(): void {
    // 組み立ては仮に固定する（組み立て画面は #36）
    const result = newGame(Date.now(), [
      { legs: 4, cannons: ["cheese", "jerky"] },
      { legs: 6, cannons: ["sweetPotato", "cheese", "jerky"] },
    ]);
    if (!result.ok) throw new Error(result.reason);
    this.graphics = this.add.graphics();
    this.render(result.state);
  }

  /** 状態を描き直す */
  render(state: GameState): void {
    this.state = state;
    this.graphics.clear();
    for (const text of this.texts) text.destroy();
    this.texts = [];

    this.drawTerrain();
    this.state.foods.forEach((food) => {
      const height = this.state.heights[food.column] ?? 0;
      this.graphics.fillStyle(FOOD_COLORS[food.kind]);
      this.graphics.fillCircle(columnCenterX(food.column), groundTopY(height) - 10, 10);
    });
    this.state.dogs.forEach((dog, player) => {
      // プレイヤー1は右向き、プレイヤー2は左向き（相手のほうを向く）
      this.drawDog(dog, DOG_COLORS[player as 0 | 1], player === 0 ? 1 : -1);
    });
    this.drawStatus();
  }

  private drawTerrain(): void {
    this.state.heights.forEach((height, column) => {
      const top = groundTopY(height);
      this.graphics.fillStyle(0x4f9a4a);
      this.graphics.fillRect(column * CELL, top, CELL, GROUND_Y - top + 96);
      this.graphics.lineStyle(1, 0x3d7a39);
      this.graphics.strokeRect(column * CELL, top, CELL, GROUND_Y - top + 96);
    });
  }

  private drawDog(dog: Dog, color: number, facing: 1 | -1): void {
    const x = columnCenterX(dog.column);
    const ground = groundTopY(this.state.heights[dog.column] ?? 0);
    // 胴長の体と頭（仮の図形）
    this.graphics.fillStyle(color);
    this.graphics.fillRoundedRect(x - 26, ground - 30, 52, 20, 8);
    this.graphics.fillCircle(x + 26 * facing, ground - 30, 10);
    // 足の本数ぶんの線
    this.graphics.lineStyle(3, color);
    for (let i = 0; i < dog.legs; i++) {
      const legX = x - 22 + (44 * i) / Math.max(dog.legs - 1, 1);
      this.graphics.lineBetween(legX, ground - 12, legX, ground);
    }
    // 背中の砲台（積んだ食べ物の色）
    dog.cannons.forEach((food, i) => {
      this.graphics.fillStyle(0x555555);
      this.graphics.fillRect(x - 20 + i * 14, ground - 44, 10, 14);
      this.graphics.fillStyle(FOOD_COLORS[food]);
      this.graphics.fillCircle(x - 15 + i * 14, ground - 46, 4);
    });
  }

  private drawStatus(): void {
    const style = { fontFamily: "sans-serif", fontSize: "22px", color: "#2b1d14" };
    this.state.dogs.forEach((dog, player) => {
      const x = player === 0 ? 24 : GAME_WIDTH - 24;
      const label = `${PLAYER_NAMES[player as 0 | 1]}\n腰 ${dog.back}　満腹 ${dog.fullness}`;
      this.texts.push(this.add.text(x, 20, label, style).setOrigin(player === 0 ? 0 : 1, 0));
    });
    const { outcome } = this.state;
    const turn =
      outcome.kind === "ongoing"
        ? `${this.state.turnCount} / ${TURN_LIMIT} ターン　${PLAYER_NAMES[this.state.turn]}の番`
        : "決着";
    this.texts.push(this.add.text(GAME_WIDTH / 2, 20, turn, style).setOrigin(0.5, 0));
  }
}
