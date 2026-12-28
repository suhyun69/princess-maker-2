/** world.mjs의 타입 */
export type Delta = [at: number, by: number];
/** 달라지는 양의 목록이 이 플레이어에게 얼마나 좋은지 */
export type Value = (list: Delta[]) => number;
export type Trip = { kind: string; region: number; chance: number; list: Delta[]; gold: number; index?: number; stat?: string; name?: string };
/** 이달에 있는 날들 */
export type Today = { birthday: boolean; summer: boolean; winter: boolean; newYear: boolean; father: boolean };
export type WorldPlay = {
  v: Float64Array;
  /** 행동으로 기른 능력치. v는 여기에 아이템과 이벤트를 더한 값이다. */
  own: Float64Array;
  /** 평가 순번 → 깎인 평가 */
  minus: Float64Array;
  items: Record<string, number>;
  trips: number;
  /** 대회 순번 → 우승 횟수 */
  wins: number[];
  gold: number;
  /** 능력치가 달라질 때마다 1씩 오른다. */
  stamp: number;
  ties: number[];
  rand: () => number;
  tiesTotal: () => number;
  /** 지금까지 보낸 달 수(수확제는 빼고 1부터)와 나이 */
  month: number;
  age: number;
  /** 종류 → 입고 있는 것 */
  worn: Record<string, string>;
  /** 하복과 동복이 있는지 */
  summer: boolean;
  winter: boolean;
  /** 그린 그림 수와 가장 잘된 그림의 점수 */
  works: number;
  work: number;
  /** 저절로 일어난 일을 알려 준다. 게임만 쓴다. */
  note?: (what: string) => void;
};
export type World = {
  on: boolean;
  init(p: object): void;
  refresh(p: WorldPlay): void;
  deltas(p: WorldPlay, list: Delta[]): Delta[];
  /** 가진 것과 입은 것의 효과를 다시 계산한다. */
  regear(p: WorldPlay): void;
  open(p: WorldPlay, today: Today, drills: number, buys: boolean): void;
  begin(p: WorldPlay, month: number, value: Value, drills: number): void;
  end(p: WorldPlay, value: Value, lessons: number): void;
  rest(p: WorldPlay): void;
  bestTrip(p: WorldPlay, value: Value): [Trip | null, number];
  anyTrip(p: WorldPlay, value: Value): Trip | null;
  tripOptions(p: WorldPlay, all?: boolean): Trip[];
  contestOf(p: WorldPlay, index: number): { chance: number };
  compete(p: WorldPlay, index: number): { won: boolean; rounds: number };
  paint(p: WorldPlay, lessons: number): void;
  peddlerComes(p: WorldPlay): boolean;
  canHold(p: WorldPlay, name: string): boolean;
  oldEnough(p: WorldPlay, name: string): boolean;
  travel(p: WorldPlay, trip: Trip): boolean;
  discount(p: WorldPlay): number;
  gain(p: WorldPlay, name: string): void;
};
export type ItemData = {
  kind: string; price?: number; age?: number; peddler?: boolean; iron?: boolean;
  give?: Record<string, number>; rep?: Record<string, number>; once?: Record<string, number>;
};
export const ITEMS: Record<string, ItemData>;
export const SEASON_PRICE: { summer: number; winter: number };
export const REGIONS: string[];
export const CONTESTS: string[];
export const TRIP: string;
export function createWorld(options: {
  at: Record<string, number>; REP: number; fieldOf: number[]; max: number[]; basicMax: number; rate: number; cap: number;
  set: Record<string, number>;
}): World;
