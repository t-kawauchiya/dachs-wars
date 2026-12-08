// ゲームの数値。バランスの調整はこのファイルだけで行う。
// 決まりは docs/game-design.md にある。「仮」と書いた値は、遊んでみて8〜12ターンで決着するように調整する。

export type FoodParams = {
  /** 飛距離。平らな地面で、全力で45度に撃ったときに何列先まで飛ぶか */
  range: number;
  /** におい（何マス先の犬まで気づかせるか） */
  scent: number;
  /** 食いつき（その餌に向かって1ターンに何マス進むか） */
  bite: number;
  /** 満腹感（体重の増え方も比例） */
  fullness: number;
};

// 値はすべて仮。大小の順番だけを game-design.md の「食べ物の種類（v1）」に合わせている。
// 飛距離は、最初の位置（START_COLUMNS）から全力で撃ったときの届き方で決めた（#47）。
// ジャーキーは相手の最初の位置を越え、チーズは相手をにおいで釣れる近さまで、さつまいもは真ん中の丘を越えて届く。
// これより短いと、どの食べ物も相手に届かず、試合が動かないままターン上限で終わっていた。
export const FOODS = {
  jerky: { range: 17, scent: 2, bite: 1, fullness: 10 },
  cheese: { range: 13, scent: 5, bite: 3, fullness: 5 },
  sweetPotato: { range: 12, scent: 3, bite: 2, fullness: 20 },
} as const satisfies Record<string, FoodParams>;

export type FoodKind = keyof typeof FOODS;

/** 足の本数の範囲 */
export const LEGS = { min: 4, max: 10 } as const;

/** 砲台の数の範囲 */
export const CANNONS = { min: 1, max: 3 } as const;

/** 隣のマスとの高低差の上限（段） */
export const MAX_STEP_DIFF = 2;

/** ターン上限（game-design.md でも仮に15） */
export const TURN_LIMIT = 15;

/** 満腹がこの値になると寝て負け */
export const FULLNESS_MAX = 100;

/** 腰の最大値。0になると負け（仮） */
export const BACK_MAX = 100;

/**
 * 最初の地形。列ごとの高さ（段）を左から並べる（仮）。
 * 真ん中に低い丘がある左右対称の形で、1ターン目から丘を越えさせて腰を狙える。
 */
export const STAGE_HEIGHTS = [0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0] as const;

/** ステージの列の数 */
export const COLUMNS = STAGE_HEIGHTS.length;

/** 1つのマスに積める高さの上限（段）。画面に収めるため（仮） */
export const MAX_HEIGHT = 6;

/** 重力（段/秒²）。弾道の計算に使う */
export const GRAVITY = 10;

/** 弾道を計算する1コマの時間（秒）。1コマで弾が1列より多く進まない長さにする */
export const TICK = 1 / 30;

/** 砲台の高さ（段）。弾は犬のいる列の真ん中の、地面からこの高さから飛び出す（仮） */
export const CANNON_HEIGHT = 1;

/** 足による移動の補正。足が LEGS.min より何本多いかをこの数で割った分（切り捨て）だけ、1ターンに多く進む（仮） */
export const LEGS_PER_EXTRA_MOVE = 3;

/** 体重の基本（仮） */
export const BASE_WEIGHT = 10;

/** 砲台1門の重さ（仮） */
export const CANNON_WEIGHT = 3;

/** 満腹がこの値だけ増えるごとに、体重が1増える（仮） */
export const FULLNESS_PER_WEIGHT = 10;

/** 段差を1段登ったときの腰のダメージは、体重 × この値 ÷ 足の本数（切り捨て）（仮） */
export const CLIMB_DAMAGE = 4;

/** 試合の始めに犬がいる列。プレイヤー0は左端から、プレイヤー1は右端から3列目（仮） */
export const START_COLUMNS = [2, COLUMNS - 3] as const;
