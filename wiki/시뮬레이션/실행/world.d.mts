/** world.mjs의 타입 */
export type Delta = [at: number, by: number];
/** 달라지는 양의 목록이 이 플레이어에게 얼마나 좋은지 */
export type Value = (list: Delta[]) => number;
export type Trip = { kind: string; region: number; chance: number; list: Delta[]; gold: number; index?: number; stat?: string };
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
};
export type World = {
  on: boolean;
  init(p: object): void;
  refresh(p: WorldPlay): void;
  deltas(p: WorldPlay, list: Delta[]): Delta[];
  begin(p: WorldPlay, month: number, value: Value, drills: number): void;
  end(p: WorldPlay, value: Value, paintings: number): void;
  rest(p: WorldPlay): void;
  bestTrip(p: WorldPlay, value: Value): [Trip | null, number];
  anyTrip(p: WorldPlay, value: Value): Trip | null;
  travel(p: WorldPlay, trip: Trip): boolean;
  discount(p: WorldPlay): number;
  gain(p: WorldPlay, name: string): void;
};
export const ITEMS: Record<string, { kind: string; price?: number }>;
export const REGIONS: string[];
export const CONTESTS: string[];
export const TRIP: string;
export function createWorld(options: {
  at: Record<string, number>; REP: number; fieldOf: number[]; max: number[]; basicMax: number; rate: number; cap: number;
  set: Record<string, number>;
}): World;
