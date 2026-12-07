import {
  type Action,
  type Dog,
  type FoodKind,
  type GameState,
  newGame,
  type StepError,
  step,
  TURN_LIMIT,
} from "@dachs/core";
import Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../config";
import { aimFromDrag, columnAt, FULL_DRAG } from "../input";
import { CELL, columnCenterX, GROUND_Y, groundTopY } from "../layout";

/** 餌の色（仮の図形） */
const FOOD_COLORS: Record<FoodKind, number> = {
  jerky: 0x8b3a1a,
  cheese: 0xf2c94c,
  sweetPotato: 0x9b51e0,
};

const FOOD_NAMES: Record<FoodKind, string> = {
  jerky: "ジャーキー",
  cheese: "チーズ",
  sweetPotato: "さつまいも",
};

/** できないアクションの理由を、画面に出す言葉にする */
const STEP_ERROR_MESSAGES: Record<StepError, string> = {
  outOfStage: "ステージの外には置けない",
  dog: "犬がいるマスには置けない",
  food: "餌があるマスには置けない",
  tooSteep: "隣との差が2段を超えるので置けない",
  tooHigh: "これ以上は高くできない",
  noCannon: "その砲台はない",
  invalidAim: "その向きと強さでは撃てない",
  ended: "試合は終わっている",
};

/** 手番の犬からこの距離（px）以内で押し始めると、引っ張って撃つ操作になる */
const GRAB_RADIUS = 60;

/** これより短い動きは、引っ張りではなくタップとみなす（px） */
const TAP_SLOP = 10;

const DOG_COLORS = [0xc0712f, 0x6b4226] as const;
const PLAYER_NAMES = ["プレイヤー1", "プレイヤー2"] as const;

/** 試合の画面。状態を受け取って描き直すだけで、状態の中身は変えない */
export class GameScene extends Phaser.Scene {
  private state!: GameState;
  private graphics!: Phaser.GameObjects.Graphics;
  private texts: Phaser.GameObjects.Text[] = [];
  private aimGraphics!: Phaser.GameObjects.Graphics;
  private message!: Phaser.GameObjects.Text;
  /** メッセージを消すタイマー。新しいメッセージを出すときに作り直す */
  private hideTimer: Phaser.Time.TimerEvent | undefined;
  /** 手番のプレイヤーが選んでいる砲台 */
  private cannon = 0;
  /** 押し始めた位置と、それが手番の犬の上だったか */
  private press: { x: number; y: number; onDog: boolean } | undefined;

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
    this.aimGraphics = this.add.graphics();
    this.message = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 120, "", {
        fontFamily: "sans-serif",
        fontSize: "28px",
        color: "#ffffff",
        backgroundColor: "#00000099",
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(10)
      .setVisible(false);
    this.render(result.state);

    this.input.on("pointerdown", this.onDown, this);
    this.input.on("pointermove", this.onMove, this);
    this.input.on("pointerup", this.onUp, this);
  }

  private onDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    // 砲台のボタンを押したときは、盤面の操作にしない
    if (over.length > 0) return;
    const dog = this.state.dogs[this.state.turn];
    const dogX = columnCenterX(dog.column);
    const dogY = groundTopY(this.state.heights[dog.column] ?? 0) - 25;
    const onDog = Math.hypot(pointer.x - dogX, pointer.y - dogY) <= GRAB_RADIUS;
    this.press = { x: pointer.x, y: pointer.y, onDog };
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    this.aimGraphics.clear();
    // 決着のあとは撃てないので、照準の線を出さない（離せば、できない理由を出す）
    if (this.press?.onDog !== true || !pointer.isDown || this.state.outcome.kind !== "ongoing") {
      return;
    }
    // 撃つ向きと強さを、手番の犬から伸びる線で見せる
    const aim = aimFromDrag(this.press, pointer);
    const dog = this.state.dogs[this.state.turn];
    const fromX = columnCenterX(dog.column);
    const fromY = groundTopY(this.state.heights[dog.column] ?? 0) - 44;
    const toX = fromX + aim.x * FULL_DRAG * 0.6;
    const toY = fromY - aim.y * FULL_DRAG * 0.6;
    this.aimGraphics.lineStyle(6, 0xffffff, 0.9);
    this.aimGraphics.lineBetween(fromX, fromY, toX, toY);
    this.aimGraphics.fillStyle(0xffffff, 0.9);
    this.aimGraphics.fillCircle(toX, toY, 8);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const press = this.press;
    this.press = undefined;
    this.aimGraphics.clear();
    if (press === undefined) return;
    const moved = Math.hypot(pointer.x - press.x, pointer.y - press.y);
    if (press.onDog && moved > TAP_SLOP) {
      this.act({ type: "shoot", cannon: this.cannon, aim: aimFromDrag(press, pointer) });
    } else if (moved <= TAP_SLOP) {
      this.act({ type: "placeStep", column: columnAt(pointer.x) });
    }
  }

  /** アクションを step に渡す。できなければ状態を変えずに、理由を画面に出す */
  private act(action: Action): void {
    const result = step(this.state, action);
    if (!result.ok) {
      this.showMessage(STEP_ERROR_MESSAGES[result.reason]);
      return;
    }
    if (result.state.turn !== this.state.turn) this.cannon = 0;
    this.render(result.state);
  }

  private showMessage(text: string): void {
    this.message.setText(text).setVisible(true);
    this.hideTimer?.remove();
    this.hideTimer = this.time.delayedCall(1500, () => this.message.setVisible(false));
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
    if (outcome.kind === "ongoing") this.drawCannonButtons();
  }

  /** 手番のプレイヤーの砲台を選ぶボタン。1門だけなら出さない */
  private drawCannonButtons(): void {
    const { cannons } = this.state.dogs[this.state.turn];
    if (cannons.length < 2) return;
    cannons.forEach((food, i) => {
      const selected = i === this.cannon;
      const button = this.add
        .text(GAME_WIDTH / 2 + (i - (cannons.length - 1) / 2) * 180, 64, FOOD_NAMES[food], {
          fontFamily: "sans-serif",
          fontSize: "22px",
          color: selected ? "#ffffff" : "#2b1d14",
          backgroundColor: selected ? "#c0712f" : "#ffffffaa",
          padding: { x: 14, y: 6 },
        })
        .setOrigin(0.5, 0)
        .setInteractive({ useHandCursor: true });
      button.on("pointerdown", () => {
        this.cannon = i;
        this.render(this.state);
      });
      this.texts.push(button);
    });
  }
}
