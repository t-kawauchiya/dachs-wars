// 縦持ちの判定。Phaser に依存しないので、テストできる。

/** 画面が縦長か。縦長では横向き16:9の画面が小さくなりすぎるので、横にしてもらう */
export function isPortrait(width: number, height: number): boolean {
  return height > width;
}
