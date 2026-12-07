// 決着の画面に出す内容。Phaser に依存しないので、テストできる。

import {
  type Dog,
  FULLNESS_MAX,
  margin,
  type Outcome,
  type PlayerId,
  TURN_LIMIT,
} from "@dachs/core";

export type Loss = { readonly player: PlayerId; readonly reason: "back" | "full" };

export type Result = {
  /** 勝った犬。引き分けなら undefined */
  readonly winner: PlayerId | undefined;
  /** 腰か満腹で負けた犬。ターン上限の決着では空 */
  readonly losses: readonly Loss[];
  readonly title: string;
  readonly details: readonly string[];
};

/** 腰と満腹のどちらで負けたか。負けていなければ undefined */
function lossOf(dog: Dog): Loss["reason"] | undefined {
  if (dog.back <= 0) return "back";
  if (dog.fullness >= FULLNESS_MAX) return "full";
  return undefined;
}

/** 決着した状態から、決着の画面の内容を作る */
export function resultOf(
  outcome: Exclude<Outcome, { kind: "ongoing" }>,
  dogs: readonly [Dog, Dog],
  names: readonly [string, string],
): Result {
  const losses: Loss[] = [];
  for (const player of [0, 1] as const) {
    const reason = lossOf(dogs[player]);
    if (reason !== undefined) losses.push({ player, reason });
  }
  const lines = losses.map(({ player, reason }) =>
    reason === "back"
      ? `${names[player]}の犬は腰を痛めて、整体院へ…`
      : `${names[player]}の犬は、お腹いっぱいで寝てしまった`,
  );
  if (losses.length === 0) {
    lines.push(
      `${TURN_LIMIT}ターンたっても決着しなかった`,
      `負けまでの余裕　${names[0]} ${margin(dogs[0])}　${names[1]} ${margin(dogs[1])}`,
    );
  }
  const winner = outcome.kind === "win" ? outcome.winner : undefined;
  const title = winner === undefined ? "引き分け" : `${names[winner]}の勝ち！`;
  return { winner, losses, title, details: lines };
}
