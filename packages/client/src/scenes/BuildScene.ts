import { type Build, CANNONS, FOODS, type FoodKind, LEGS } from "@dachs/core";
import Phaser from "phaser";
import {
  buildEffects,
  FOOD_KINDS,
  type MatchSetup,
  type Mode,
  randomBuild,
  toCannons,
} from "../build";
import { GAME_WIDTH } from "../config";
import { DogView } from "../dogView";
import { button, FOOD_NAMES } from "../ui";

const TEXT = { fontFamily: "sans-serif", fontSize: "24px", color: "#2b1d14" } as const;
const SMALL = { ...TEXT, fontSize: "20px", color: "#4a3426" } as const;

/** 試合前の組み立て画面。2人対戦ではプレイヤー1、2の順に選ぶ */
export class BuildScene extends Phaser.Scene {
  private mode: Mode = "cpu";
  private builds: Build[] = [];
  private legs: number = LEGS.min;
  private foods: FoodKind[] = [];
  private objects: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super("build");
  }

  init(data: { mode: Mode }): void {
    this.mode = data.mode;
    this.builds = [];
    this.reset();
  }

  create(): void {
    this.draw();
  }

  private reset(): void {
    this.legs = 6;
    this.foods = ["jerky", "cheese"];
  }

  private draw(): void {
    for (const object of this.objects) object.destroy();
    this.objects = [];
    const add = <T extends Phaser.GameObjects.GameObject>(object: T) => {
      this.objects.push(object);
      return object;
    };
    const cannons = toCannons(this.foods) ?? ["jerky"];
    const build: Build = { legs: this.legs, cannons };
    const player = this.builds.length;
    const who = this.mode === "cpu" ? "あなた" : `プレイヤー${player + 1}`;
    add(
      this.add
        .text(GAME_WIDTH / 2, 30, `${who}の犬を組み立てる`, { ...TEXT, fontSize: "36px" })
        .setOrigin(0.5, 0),
    );

    // 足
    const effects = buildEffects(build);
    add(this.add.text(80, 120, `足 ${this.legs}本`, { ...TEXT, fontSize: "30px" }));
    add(button(this, 300, 138, "−", () => this.setLegs(this.legs - 1)));
    add(button(this, 370, 138, "＋", () => this.setLegs(this.legs + 1)));
    add(
      this.add.text(
        440,
        112,
        `1ターンに歩く数：食いつき ＋${effects.extraMove}マス（足が多いほど餌に飛びつき、食べすぎる）\n1段登るときの腰のダメージ：${effects.climbDamage}（足が多いほど、砲台が少ないほど小さい。食べると増える）`,
        SMALL,
      ),
    );

    // 砲台
    add(this.add.text(80, 220, `砲台 ${this.foods.length}門`, { ...TEXT, fontSize: "30px" }));
    add(button(this, 300, 238, "−", () => this.setCannonCount(this.foods.length - 1)));
    add(button(this, 370, 238, "＋", () => this.setCannonCount(this.foods.length + 1)));
    add(
      this.add.text(
        440,
        224,
        "砲台が多いほど、撃てる餌を選べるが、重くなって腰を痛めやすい",
        SMALL,
      ),
    );
    add(this.add.text(80, 300, "積む食べ物（タップで替える）", TEXT));
    this.foods.forEach((food, i) => {
      add(button(this, 200 + i * 220, 370, FOOD_NAMES[food], () => this.cycleFood(i), true));
    });

    // 食べ物の性格
    add(this.add.text(80, 430, "食べ物の性格", TEXT));
    FOOD_KINDS.forEach((kind, i) => {
      const f = FOODS[kind];
      add(
        this.add.text(
          100,
          470 + i * 34,
          `${FOOD_NAMES[kind]}：飛距離 ${f.range}　におい ${f.scent}マス　食いつき ${f.bite}マス　満腹 +${f.fullness}`,
          SMALL,
        ),
      );
    });

    // 選んだ組み立ての犬を見せる
    const preview = new DogView(this, build, player === 0 ? 0 : 1);
    preview.place(1040, 600, 1);
    preview.container.setScale(1.6);
    add(preview.container);

    add(button(this, GAME_WIDTH / 2, 660, "これで決める", () => this.decide(build)));
  }

  private setLegs(legs: number): void {
    this.legs = Phaser.Math.Clamp(legs, LEGS.min, LEGS.max);
    this.draw();
  }

  private setCannonCount(count: number): void {
    const next = Phaser.Math.Clamp(count, CANNONS.min, CANNONS.max);
    this.foods = Array.from({ length: next }, (_, i) => this.foods[i] ?? "jerky");
    this.draw();
  }

  private cycleFood(index: number): void {
    const food = this.foods[index];
    if (food === undefined) return;
    this.foods[index] = FOOD_KINDS[(FOOD_KINDS.indexOf(food) + 1) % FOOD_KINDS.length] ?? food;
    this.draw();
  }

  private decide(build: Build): void {
    this.builds.push(build);
    if (this.mode === "cpu") this.builds.push(randomBuild(Math.random));
    const [first, second] = this.builds;
    if (first === undefined || second === undefined) {
      // 2人対戦の2人目
      this.reset();
      this.draw();
      return;
    }
    const setup: MatchSetup = { mode: this.mode, builds: [first, second] };
    this.scene.start("game", setup);
  }
}
