// 犬の絵を、パーツの組み立てで作る。足の本数と砲台に合わせて並べ、表情は頭のパーツを替えて出す。

import { type Build, LEGS, type PlayerId } from "@dachs/core";
import Phaser from "phaser";
import { partKey, RESOLUTION } from "./parts";

export type Pose = "normal" | "pain" | "eat" | "sleep" | "happy";

/** 胴の長さ（px）。足が多いほど胴長になる */
export function bodyLength(legs: number): number {
  return 84 + (legs - LEGS.min) * 8;
}

/** 胴の角の丸み。NineSlice で伸ばしても、ここは伸ばさない（SVG の rx と同じ） */
const BODY_CORNER = 18;
const BODY_HEIGHT = 36;
const LEG_HEIGHT = 22;
/** 寝たときに体を下ろす量 */
const SLEEP_DROP = 14;

/** 1匹の犬の絵。原点は足元の中央で、右を向いている */
export class DogView {
  readonly container: Phaser.GameObjects.Container;
  /** 足以外（寝たときに下ろす部分） */
  private readonly upper: Phaser.GameObjects.Container;
  private readonly legs: Phaser.GameObjects.Image[] = [];
  private readonly head: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly player: PlayerId;
  private pose: Pose = "normal";

  constructor(scene: Phaser.Scene, build: Build, player: PlayerId) {
    this.player = player;
    const key = (name: string) => partKey(player, name);
    const image = (x: number, y: number, name: string) =>
      scene.add.image(x, y, key(name)).setScale(1 / RESOLUTION);
    const length = bodyLength(build.legs);
    const half = length / 2;

    // 毛の足は前後に2本ずつ。5本目からは機械の足を、そのあいだに並べる
    const furX = [-half + 14, -half + 26, half - 26, half - 14];
    const mechCount = build.legs - LEGS.min;
    const mechX = Array.from(
      { length: mechCount },
      (_, i) => -half + 38 + ((length - 76) * (i + 0.5)) / mechCount,
    );
    for (const x of mechX) this.legs.push(image(x, 0, "mech-leg").setOrigin(0.5, 1));
    for (const x of furX) this.legs.push(image(x, 0, "leg").setOrigin(0.5, 1));

    const bodyY = -LEG_HEIGHT + 6;
    this.tail = image(-half + 8, bodyY - BODY_HEIGHT + 12, "tail").setOrigin(0.9, 0.87);
    const body = scene.add
      .nineslice(
        0,
        bodyY,
        key("body"),
        undefined,
        length * RESOLUTION,
        BODY_HEIGHT * RESOLUTION,
        BODY_CORNER * RESOLUTION,
        BODY_CORNER * RESOLUTION,
        0,
        0,
      )
      .setScale(1 / RESOLUTION)
      .setOrigin(0.5, 1);
    // 背中の砲台と、積んだ食べ物
    const cannons = build.cannons.flatMap((food, i) => {
      const x = -half + 22 + i * 26;
      const y = bodyY - BODY_HEIGHT + 6;
      return [
        image(x, y, "cannon").setOrigin(0.4, 1),
        image(x - 2, y - 24, `food-${food}`).setScale(0.7 / RESOLUTION),
      ];
    });
    this.head = image(half - 6, bodyY - BODY_HEIGHT + 4, "head-normal").setOrigin(0.3, 0.75);

    this.upper = scene.add.container(0, 0, [this.tail, body, ...cannons, this.head]);
    this.container = scene.add.container(0, 0, [...this.legs, this.upper]);
  }

  /** 表情と姿勢を変える。寝ると足をたたみ、体を地面に下ろす。痛いとしっぽが下がる */
  setPose(pose: Pose): void {
    if (pose === this.pose) return;
    this.pose = pose;
    this.head.setTexture(partKey(this.player, `head-${pose}`));
    const sleeping = pose === "sleep";
    for (const leg of this.legs) leg.setVisible(!sleeping);
    this.upper.y = sleeping ? SLEEP_DROP : 0;
    this.tail.setAngle(pose === "pain" ? -50 : pose === "happy" ? 15 : 0);
  }

  /** 腰を痛めた瞬間に赤くする */
  setHurt(hurt: boolean): void {
    // 胴（NineSlice）は色を付けられないので、画像のパーツだけを赤くする
    for (const child of [...this.legs, ...this.upper.list]) {
      if (!(child instanceof Phaser.GameObjects.Image)) continue;
      if (hurt) child.setTint(0xff7070);
      else child.clearTint();
    }
  }

  /** 足元の位置と、向き（1 で右、-1 で左） */
  place(x: number, ground: number, facing: 1 | -1): void {
    this.container.setPosition(x, ground);
    this.container.scaleX = facing;
  }
}
