// ゲームのルール。Phaserにもブラウザにも依存しない純粋なTypeScript。
// 状態は step(state, action) → { state, events } で進める（game.ts）。
export * from "./ballistics";
export * from "./cpu";
export * from "./eating";
export * from "./game";
export * from "./movement";
export * from "./outcome";
export * from "./params";
export { createRng, type Rng } from "./rng";
export * from "./terrain";
export * from "./types";
