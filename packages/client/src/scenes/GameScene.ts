import {
  type Action,
  chooseAction,
  type Dog,
  type GameEvent,
  type GameState,
  newGame,
  type Point,
  type StepError,
  step,
  TURN_LIMIT,
} from "@dachs/core";
import Phaser from "phaser";
import type { MatchSetup } from "../build";
import { GAME_HEIGHT, GAME_WIDTH } from "../config";
import { bodyLength, DogView, type Pose } from "../dogView";
import { aimFromDrag, columnAt, FULL_DRAG } from "../input";
import { CELL, columnCenterX, GROUND_Y, groundTopY, toScreen } from "../layout";
import { partKey, RESOLUTION } from "../parts";
import { resultOf } from "../result";
import { button, FOOD_NAMES } from "../ui";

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
/** 遊び方を、このページで一度出したか */
let guideShown = false;

/** これより短い動きは、引っ張りではなくタップとみなす（px） */
const TAP_SLOP = 10;

/** 腰の残りがこれより少ないと、いつも痛そうな顔をする */
const PAIN_BACK = 45;

const LOSE_REASONS = { back: "腰を痛めた", full: "満腹で寝た", timeout: "ターン切れ" } as const;
/** CPU の手を打つ前に待つ時間（ms）。何をするか見えるように、少し間を置く */
const CPU_DELAY = 600;

/** 試合の画面。状態を受け取って描き直すだけで、状態の中身は変えない */
export class GameScene extends Phaser.Scene {
  private state!: GameState;
  private graphics!: Phaser.GameObjects.Graphics;
  /** 描き直すたびに作り直すもの（文字、地面の餌） */
  private texts: Phaser.GameObjects.GameObject[] = [];
  private aimGraphics!: Phaser.GameObjects.Graphics;
  /** 手番の犬の「引っ張って撃つ」の印 */
  private dogHint!: Phaser.GameObjects.Container;
  /** 試合の始めに出す遊び方。消したら undefined */
  private guide: Phaser.GameObjects.Container | undefined;
  private guideTimer: Phaser.Time.TimerEvent | undefined;
  /** 撃つ前の「ステージの外」の札 */
  private previewLabel: Phaser.GameObjects.Text | undefined;
  private message!: Phaser.GameObjects.Text;
  /** メッセージを消すタイマー。新しいメッセージを出すときに作り直す */
  private hideTimer: Phaser.Time.TimerEvent | undefined;
  /** 手番のプレイヤーが選んでいる砲台 */
  private cannon = 0;
  /** 押し始めた位置と、それが手番の犬の上だったか */
  private press: { x: number; y: number; onDog: boolean } | undefined;
  /** 演出のあいだは true。操作を受け付けない */
  private busy = false;
  /** 演出で動かしている犬の位置（画面の x と地面の y）。なければ列の位置に描く */
  private dogPositions: ({ x: number; ground: number } | undefined)[] = [undefined, undefined];
  private hurt = [false, false];
  private asleep = [false, false];
  private shotImage!: Phaser.GameObjects.Image;
  private dogViews!: readonly [DogView, DogView];
  private eating = [false, false];
  /** 演出で向きを変えている犬の向き。なければ相手のほうを向く */
  private facings: (1 | -1 | undefined)[] = [undefined, undefined];
  private happy = [false, false];
  private setup!: MatchSetup;
  private playerNames: readonly [string, string] = ["プレイヤー1", "プレイヤー2"];
  /** 決着の画面を出したら true。盤面の操作を受け付けない */
  private resultShown = false;

  constructor() {
    super("game");
  }

  init(setup: MatchSetup): void {
    this.setup = setup;
    this.playerNames = setup.mode === "cpu" ? ["あなた", "CPU"] : ["プレイヤー1", "プレイヤー2"];
  }

  create(): void {
    // 先攻を決める乱数のシードは、試合ごとに変える
    const result = newGame(Math.floor(Math.random() * 0x7fffffff), this.setup.builds);
    if (!result.ok) throw new Error(result.reason);
    this.graphics = this.add.graphics();
    // 照準の線は犬の絵（depth 2）より上に描く
    this.aimGraphics = this.add.graphics().setDepth(2.5);
    this.dogViews = [
      new DogView(this, this.setup.builds[0], 0),
      new DogView(this, this.setup.builds[1], 1),
    ];
    for (const view of this.dogViews) view.container.setDepth(2);
    this.shotImage = this.add
      .image(0, 0, partKey(0, "food-jerky"))
      .setScale(1 / RESOLUTION)
      .setDepth(3)
      .setVisible(false);
    this.eating = [false, false];
    this.facings = [undefined, undefined];
    this.happy = [false, false];
    // もう一度遊ぶときは同じシーンを作り直すので、前の試合の値をここで戻す
    this.busy = false;
    this.resultShown = false;
    this.cannon = 0;
    this.press = undefined;
    this.texts = [];
    this.hideTimer = undefined;
    this.dogPositions = [undefined, undefined];
    this.hurt = [false, false];
    this.asleep = [false, false];
    this.previewLabel = undefined;
    this.dogHint = this.createDogHint();
    // 遊び方は、ページを開いて最初の試合にだけ出す（「もう一度」のたびには出さない）
    this.guide = guideShown ? undefined : this.createGuide();
    guideShown = true;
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
    // キャンバスの外で指を離したときも、離したことにする
    this.input.on("pointerupoutside", this.onUp, this);
    // 遊び方が出ているときは、閉じてから CPU が動く（closeGuide で始める）
    void this.playCpu();
  }

  /** CPU 戦で、CPU の手番か */
  private isCpuTurn(): boolean {
    return (
      this.setup.mode === "cpu" && this.state.turn === 1 && this.state.outcome.kind === "ongoing"
    );
  }

  /** 手番の犬の上に出す、引っ張って撃てることを示す印。輪が脈打つ */
  private createDogHint(): Phaser.GameObjects.Container {
    const ring = this.add.circle(0, -30, 46).setStrokeStyle(4, 0xffffff, 0.9);
    const label = this.add
      .text(0, -112, "引っ張って撃つ", {
        fontFamily: "sans-serif",
        fontSize: "20px",
        color: "#ffffff",
        backgroundColor: "#c0712fdd",
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: ring,
      scale: 1.15,
      alpha: 0.4,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
    return this.add.container(0, 0, [ring, label]).setDepth(2.6).setVisible(false);
  }

  /** 試合の始めに出す遊び方。タップか6秒で消える */
  private createGuide(): Phaser.GameObjects.Container {
    const lines = [
      "遊び方",
      "・地面の列をタップ … その列に段差を1段置く",
      "・自分の犬を押したまま引っ張って離す … 餌を撃つ（引いた向きと反対へ飛ぶ）",
      "・犬は自分では動かせない。においの届く餌へ勝手に歩く",
      "・相手の犬を餌で釣って段差を登らせ、腰を0にするか、満腹100で寝かせたら勝ち",
    ];
    const panel = this.add.rectangle(0, 0, 980, 250, 0x2b1d14, 0.9);
    const text = this.add
      .text(-460, -105, lines.join("\n"), {
        fontFamily: "sans-serif",
        fontSize: "24px",
        color: "#ffffff",
        lineSpacing: 12,
      })
      .setOrigin(0, 0);
    const close = this.add
      .text(460, 105, "タップで閉じる", {
        fontFamily: "sans-serif",
        fontSize: "18px",
        color: "#f2c94c",
      })
      .setOrigin(1, 1);
    const guide = this.add.container(GAME_WIDTH / 2, 330, [panel, text, close]).setDepth(30);
    this.guideTimer = this.time.delayedCall(6000, () => this.closeGuide());
    return guide;
  }

  private closeGuide(): void {
    if (this.guide === undefined) return;
    this.guideTimer?.remove();
    this.guideTimer = undefined;
    this.guide.destroy();
    this.guide = undefined;
    // 手番の犬の印を出すために描き直す
    this.render(this.state);
    void this.playCpu();
  }

  /** CPU の手番なら、少し待ってから chooseAction の手を、人の手と同じように進める */
  private async playCpu(): Promise<void> {
    if (!this.isCpuTurn() || this.guide !== undefined) return;
    this.busy = true;
    this.render(this.state);
    await this.wait(CPU_DELAY);
    this.busy = false;
    const action = chooseAction(this.state);
    if (action !== undefined) await this.act(action);
  }

  private onDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    // 遊び方が出ているときは、閉じるだけにする
    if (this.guide !== undefined) {
      this.closeGuide();
      return;
    }
    // 演出のあいだと、砲台のボタンを押したときは、盤面の操作にしない
    if (this.busy || this.resultShown || this.isCpuTurn() || over.length > 0) return;
    const dog = this.state.dogs[this.state.turn];
    const dogX = columnCenterX(dog.column);
    const dogY = groundTopY(this.state.heights[dog.column] ?? 0) - 25;
    const onDog = Math.hypot(pointer.x - dogX, pointer.y - dogY) <= GRAB_RADIUS;
    this.press = { x: pointer.x, y: pointer.y, onDog };
  }

  /** 照準の線、落ちる位置、段差の置き場所、「ステージの外」の札を消す */
  private clearPreview(): void {
    this.aimGraphics.clear();
    this.previewLabel?.destroy();
    this.previewLabel = undefined;
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    this.clearPreview();
    if (this.press === undefined && !pointer.isDown && this.canAct()) {
      // 押す前は、段差を置く列を薄く示す
      const column = columnAt(pointer.x);
      // 置けるかどうかは core の step に聞く（犬や餌のある列、高さの上限の列には出さない）
      if (step(this.state, { type: "placeStep", column }).ok) {
        const top = groundTopY((this.state.heights[column] ?? 0) + 1);
        this.aimGraphics.fillStyle(0xe0702a, 0.35);
        this.aimGraphics.fillRect(column * CELL + 2, top, CELL - 4, CELL);
      }
      return;
    }
    // 決着のあとは撃てないので、照準の線を出さない（離せば、できない理由を出す）
    if (this.press?.onDog !== true || !pointer.isDown || this.state.outcome.kind !== "ongoing") {
      return;
    }
    // 撃つ向きと強さを、手番の犬から伸びる線で見せる
    const aim = aimFromDrag(this.press, pointer);
    const dog = this.state.dogs[this.state.turn];
    const fromX = columnCenterX(dog.column);
    const fromY = groundTopY(this.state.heights[dog.column] ?? 0) - 44;
    const toX = fromX + aim.x * FULL_DRAG;
    const toY = fromY - aim.y * FULL_DRAG;
    this.aimGraphics.lineStyle(6, 0xffffff, 0.9);
    this.aimGraphics.lineBetween(fromX, fromY, toX, toY);
    this.aimGraphics.fillStyle(0xffffff, 0.9);
    this.aimGraphics.fillCircle(toX, toY, 8);
    this.drawLandingPreview({ type: "shoot", cannon: this.cannon, aim });
  }

  /** 撃ったらどう飛び、どの列に落ちるかを、core の step で計算して見せる（client では推測しない） */
  private drawLandingPreview(action: Action): void {
    const result = step(this.state, action);
    if (!result.ok) return;
    const shot = result.events.find((event) => event.type === "shot");
    if (shot?.type !== "shot") return;
    // 軌道を点線で
    this.aimGraphics.fillStyle(0xffffff, 0.8);
    shot.path.forEach((point, i) => {
      if (i % 3 !== 0) return;
      const { x, y } = toScreen(point);
      this.aimGraphics.fillCircle(x, y, 3);
    });
    if (shot.landed === null) {
      this.showPreviewLabel("ステージの外", shot.path.at(-1));
      return;
    }
    const top = groundTopY(this.state.heights[shot.landed] ?? 0);
    this.aimGraphics.fillStyle(0xf2c94c, 0.55);
    this.aimGraphics.fillRect(shot.landed * CELL + 2, top - 6, CELL - 4, 6);
    this.aimGraphics.lineStyle(3, 0xf2c94c, 1);
    this.aimGraphics.strokeRect(shot.landed * CELL + 2, top - CELL, CELL - 4, CELL);
  }

  private showPreviewLabel(text: string, at: Point | undefined): void {
    const point = at === undefined ? { x: GAME_WIDTH / 2, y: 200 } : toScreen(at);
    this.previewLabel = this.add
      .text(
        Phaser.Math.Clamp(point.x, 90, GAME_WIDTH - 90),
        Phaser.Math.Clamp(point.y, 200, 600),
        text,
        {
          fontFamily: "sans-serif",
          fontSize: "22px",
          color: "#ffffff",
          backgroundColor: "#d6457acc",
          padding: { x: 8, y: 3 },
        },
      )
      .setOrigin(0.5)
      .setDepth(3);
  }

  /** 人が操作できるときか */
  private canAct(): boolean {
    return (
      !this.busy &&
      !this.resultShown &&
      this.guide === undefined &&
      this.state.outcome.kind === "ongoing" &&
      !this.isCpuTurn()
    );
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const press = this.press;
    this.press = undefined;
    this.clearPreview();
    if (press === undefined) return;
    const moved = Math.hypot(pointer.x - press.x, pointer.y - press.y);
    if (press.onDog && moved > TAP_SLOP) {
      void this.act({ type: "shoot", cannon: this.cannon, aim: aimFromDrag(press, pointer) });
    } else if (moved <= TAP_SLOP) {
      void this.act({ type: "placeStep", column: columnAt(pointer.x) });
    }
  }

  /** アクションを step に渡す。できなければ状態を変えずに、理由を画面に出す */
  private async act(action: Action): Promise<void> {
    const result = step(this.state, action);
    if (!result.ok) {
      this.showMessage(STEP_ERROR_MESSAGES[result.reason]);
      return;
    }
    if (result.state.turn !== this.state.turn) this.cannon = 0;
    this.busy = true;
    // 演出のあいだは砲台のボタンを消す
    this.render(this.state);
    try {
      for (const event of result.events) await this.play(event);
    } finally {
      // 最後は step が返した状態で描き直す。busy を先に戻すのは、砲台のボタンを描くため
      this.dogPositions = [undefined, undefined];
      this.hurt = [false, false];
      this.busy = false;
      this.render(result.state);
    }
    if (result.state.outcome.kind === "ongoing") await this.playCpu();
    else await this.showResult();
  }

  /** 決着の画面。負けた犬と勝った犬の演出をしてから、次に何をするかを選ばせる */
  private async showResult(): Promise<void> {
    const { outcome, dogs } = this.state;
    if (outcome.kind === "ongoing") return;
    this.resultShown = true;
    const result = resultOf(outcome, dogs, this.playerNames);

    // 腰で負けた犬は、痛がりながら画面の端の整体院へ歩いて退場する
    const exits = result.losses
      .filter((loss) => loss.reason === "back")
      .map(async ({ player }) => {
        const dog = dogs[player];
        const fromX = columnCenterX(dog.column);
        // 近いほうの端へ退場する
        const toLeft = fromX < GAME_WIDTH / 2;
        const toX = toLeft ? -80 : GAME_WIDTH + 80;
        const signX = toLeft ? 70 : GAME_WIDTH - 70;
        this.add.rectangle(signX, 200, 120, 90, 0xffffff).setStrokeStyle(4, 0x6b4226).setDepth(4);
        this.add
          .text(signX, 200, "整体院", {
            fontFamily: "sans-serif",
            fontSize: "28px",
            color: "#6b4226",
          })
          .setOrigin(0.5)
          .setDepth(4);
        this.hurt[player] = true;
        this.facings[player] = toLeft ? -1 : 1;
        await this.animate(1600, (t) => {
          // 通る列の地面の上を、よろよろ歩く。画面の外では端の列の高さを使う
          const x = fromX + (toX - fromX) * t;
          const column = Phaser.Math.Clamp(columnAt(x), 0, this.state.heights.length - 1);
          const ground = groundTopY(this.state.heights[column] ?? 0);
          this.dogPositions[player] = {
            x,
            ground: ground - Math.abs(Math.sin(t * Math.PI * 6)) * 6,
          };
          this.render(this.state);
        });
      });
    await Promise.all(exits);

    // 勝った犬は、褒められて跳ねる
    const { winner } = result;
    if (winner !== undefined) {
      this.happy[winner] = true;
      const dog = dogs[winner];
      const x = columnCenterX(dog.column);
      const ground = groundTopY(this.state.heights[dog.column] ?? 0);
      this.add
        .text(x, ground - 110, "えらいぞ！", {
          fontFamily: "sans-serif",
          fontSize: "28px",
          color: "#d6457a",
          fontStyle: "bold",
        })
        .setOrigin(0.5)
        .setDepth(5);
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 450,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          this.dogPositions[winner] = { x, ground: ground - Math.sin(t * Math.PI) * 24 };
          this.render(this.state);
        },
      });
    }

    this.add.rectangle(GAME_WIDTH / 2, 250, 760, 260, 0xffffff, 0.92).setDepth(20);
    this.add
      .text(GAME_WIDTH / 2, 160, result.title, {
        fontFamily: "sans-serif",
        fontSize: "48px",
        color: "#2b1d14",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(21);
    this.add
      .text(GAME_WIDTH / 2, 240, result.details.join("\n"), {
        fontFamily: "sans-serif",
        fontSize: "24px",
        color: "#4a3426",
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(21);
    button(this, GAME_WIDTH / 2 - 180, 330, "同じ組み立てでもう一度", () =>
      this.scene.restart(this.setup),
    ).setDepth(21);
    button(this, GAME_WIDTH / 2 + 190, 330, "タイトルへ", () => this.scene.start("title")).setDepth(
      21,
    );
  }

  /** イベントを1つ演出する。画面の状態は、イベントに書かれた値だけで進める */
  private async play(event: GameEvent): Promise<void> {
    const view = this.state;
    switch (event.type) {
      case "shot": {
        await this.animate(Math.min(1500, event.path.length * 20), (t) => {
          const index = Math.min(Math.floor(t * (event.path.length - 1)), event.path.length - 1);
          const point = event.path[index];
          if (point === undefined) return;
          const { x, y } = toScreen(point);
          // 食べ物が回りながら飛ぶ
          this.shotImage
            .setTexture(partKey(0, `food-${event.food}`))
            .setPosition(x, y)
            .setAngle(t * 720)
            .setVisible(true);
        });
        this.shotImage.setVisible(false);
        if (event.landed !== null) {
          this.render({
            ...view,
            foods: [...view.foods, { kind: event.food, column: event.landed }],
          });
        }
        await this.wait(200);
        return;
      }
      case "stepPlaced": {
        const heights = view.heights.map((h, i) => (i === event.column ? event.height : h));
        this.render({ ...view, heights });
        await this.wait(300);
        return;
      }
      case "moved": {
        const from = {
          x: columnCenterX(event.from),
          ground: groundTopY(view.heights[event.from] ?? 0),
        };
        const to = { x: columnCenterX(event.to), ground: groundTopY(view.heights[event.to] ?? 0) };
        await this.animate(300, (t) => {
          // 段差を登り降りするように、地面の高さも少し弾ませる
          const hop = Math.sin(t * Math.PI) * 12;
          this.dogPositions[event.player] = {
            x: from.x + (to.x - from.x) * t,
            ground: from.ground + (to.ground - from.ground) * t - hop,
          };
          this.render(view);
        });
        this.dogPositions[event.player] = undefined;
        this.render(this.withDog(view, event.player, { column: event.to }));
        return;
      }
      case "backDamaged": {
        const damaged = this.withDog(view, event.player, { back: event.back });
        this.hurt[event.player] = true;
        this.floatText(event.player, `腰 -${event.amount}`, "#d64545");
        const base = this.dogPositions[event.player];
        const dog = damaged.dogs[event.player];
        const x = columnCenterX(dog.column);
        const ground = groundTopY(damaged.heights[dog.column] ?? 0);
        await this.animate(500, (t) => {
          // 痛がって震える
          this.dogPositions[event.player] = {
            x: x + Math.sin(t * Math.PI * 8) * 5 * (1 - t),
            ground,
          };
          this.render(damaged);
        });
        this.dogPositions[event.player] = base;
        this.hurt[event.player] = false;
        this.render(damaged);
        return;
      }
      case "ate": {
        const dog = view.dogs[event.player];
        const index = view.foods.findIndex((f) => f.column === dog.column && f.kind === event.food);
        const foods = view.foods.filter((_, i) => i !== index);
        const gained = event.fullness - dog.fullness;
        if (gained > 0) this.floatText(event.player, `満腹 +${gained}`, "#2b7a2b");
        this.eating[event.player] = true;
        this.render({ ...this.withDog(view, event.player, { fullness: event.fullness }), foods });
        await this.wait(400);
        this.eating[event.player] = false;
        this.render(this.state);
        return;
      }
      case "slept": {
        this.asleep[event.player] = true;
        this.render(view);
        await this.wait(600);
        return;
      }
      case "ended": {
        this.render({ ...view, outcome: event.outcome });
        await this.wait(400);
        return;
      }
    }
  }

  /** 1匹の犬だけを変えた状態を作る */
  private withDog(state: GameState, player: 0 | 1, change: Partial<Dog>): GameState {
    const [first, second] = state.dogs;
    const dogs: GameState["dogs"] =
      player === 0 ? [{ ...first, ...change }, second] : [first, { ...second, ...change }];
    return { ...state, dogs };
  }

  /** t を 0 から 1 まで動かしながら、毎フレーム update を呼ぶ */
  private animate(duration: number, update: (t: number) => void): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration,
        onUpdate: (tween) => update(tween.getValue() ?? 0),
        onComplete: () => {
          update(1);
          resolve();
        },
      });
    });
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  /** 犬の上に、浮かんで消える文字を出す */
  private floatText(player: 0 | 1, text: string, color: string): void {
    const dog = this.state.dogs[player];
    const position = this.dogPositions[player] ?? {
      x: columnCenterX(dog.column),
      ground: groundTopY(this.state.heights[dog.column] ?? 0),
    };
    const label = this.add
      .text(position.x, position.ground - 70, text, {
        fontFamily: "sans-serif",
        fontSize: "24px",
        color,
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(5);
    this.tweens.add({
      targets: label,
      y: label.y - 40,
      alpha: 0,
      duration: 900,
      onComplete: () => label.destroy(),
    });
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
      const image = this.add
        .image(columnCenterX(food.column), groundTopY(height), partKey(0, `food-${food.kind}`))
        .setOrigin(0.5, 1)
        .setScale(1 / RESOLUTION)
        .setDepth(1);
      this.texts.push(image);
    });
    this.state.dogs.forEach((dog, player) => {
      this.drawDog(dog, player as 0 | 1);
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

  private drawDog(dog: Dog, player: 0 | 1): void {
    const position = this.dogPositions[player];
    const x = position?.x ?? columnCenterX(dog.column);
    const ground = position?.ground ?? groundTopY(this.state.heights[dog.column] ?? 0);
    // プレイヤー1は右向き、プレイヤー2は左向き（相手のほうを向く）
    const facing = this.facings[player] ?? (player === 0 ? 1 : -1);
    const view = this.dogViews[player];
    view.place(x, ground, facing);
    view.setPose(this.poseOf(dog, player));
    view.setHurt(this.hurt[player] === true);
    if (this.asleep[player]) {
      const style = { fontFamily: "sans-serif", fontSize: "22px", color: "#2b1d14" };
      // 頭の上の、少し前に出す
      const zx = x + (bodyLength(dog.legs) / 2 + 16) * facing;
      this.texts.push(
        this.add
          .text(zx, ground - 84, "Zzz", style)
          .setOrigin(0.5)
          .setDepth(3),
      );
    }
  }

  /** 演出の印と腰の残りから、犬の表情と姿勢を決める */
  private poseOf(dog: Dog, player: 0 | 1): Pose {
    if (this.asleep[player]) return "sleep";
    if (this.hurt[player]) return "pain";
    if (this.eating[player]) return "eat";
    if (this.happy[player]) return "happy";
    return dog.back < PAIN_BACK ? "pain" : "normal";
  }

  private drawStatus(): void {
    const style = { fontFamily: "sans-serif", fontSize: "22px", color: "#2b1d14" };
    this.state.dogs.forEach((dog, player) => {
      const x = player === 0 ? 24 : GAME_WIDTH - 24;
      const label = `${this.playerNames[player as 0 | 1]}\n腰 ${dog.back}　満腹 ${dog.fullness}`;
      this.texts.push(this.add.text(x, 20, label, style).setOrigin(player === 0 ? 0 : 1, 0));
    });
    const { outcome } = this.state;
    const turn =
      outcome.kind === "ongoing"
        ? `${this.state.turnCount} / ${TURN_LIMIT} ターン`
        : outcome.kind === "draw"
          ? "決着　引き分け"
          : `決着　${this.playerNames[outcome.winner]}の勝ち（${this.playerNames[outcome.winner === 0 ? 1 : 0]}が${LOSE_REASONS[outcome.reason]}）`;
    this.texts.push(this.add.text(GAME_WIDTH / 2, 20, turn, style).setOrigin(0.5, 0));
    if (outcome.kind === "ongoing") {
      // 手番を目立たせる。CPU の番には考えていることがわかるようにする
      const label = this.isCpuTurn() ? "CPU が考え中…" : `${this.playerNames[this.state.turn]}の番`;
      const banner = this.add
        .text(GAME_WIDTH / 2, 120, label, {
          fontFamily: "sans-serif",
          fontSize: "34px",
          fontStyle: "bold",
          color: "#ffffff",
          backgroundColor: this.state.turn === 0 ? "#c0712fee" : "#5c4437ee",
          padding: { x: 18, y: 6 },
        })
        .setOrigin(0.5, 0);
      this.texts.push(banner);
    }
    // 手番の犬に「引っ張って撃つ」の印を出す
    const ready = this.canAct();
    this.dogHint.setVisible(ready);
    if (ready) {
      const dog = this.state.dogs[this.state.turn];
      this.dogHint.setPosition(
        columnCenterX(dog.column),
        groundTopY(this.state.heights[dog.column] ?? 0),
      );
    }
    if (this.canAct()) this.drawCannonButtons();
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
