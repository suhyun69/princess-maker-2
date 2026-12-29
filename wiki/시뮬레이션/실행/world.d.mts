/** world.mjs의 타입 */
import type { Clash } from './battle.mjs';
import type { Calendar, Life } from './life.mjs';
export type Delta = [at: number, by: number];
/** 달라지는 양의 목록이 이 플레이어에게 얼마나 좋은지 */
export type Value = (list: Delta[]) => number;
/** 스승이 보는 성공 횟수: 검술·격투술 교육, 마법 교육, 집안일·식당·주점 근무 */
export type Done = { fight: number; magic: number; house: number };
export type Trip = { kind: string; always?: boolean; region: number; chance: number; list: Delta[]; gold: number; index?: number; stat?: string; name?: string };
/** 이달에 있는 날들 */
export type Today = { birthday: boolean; summer: boolean; winter: boolean; newYear: boolean; father: boolean; /** 수확제가 열리는 달 */ festival?: boolean };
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
  /** 스승(발키리, 페이, 도모보이)마다 찾아온 횟수와 마지막에 찾아온 달 */
  masters: number[];
  masterAt: number[];
  /** 무신을 이기면 수호신이 올려 주는 능력치. 생일의 별자리가 정한다. */
  guardian: string;
  /** 별자리, 시작할 때의 매력, 태어난 달로 정한 달력 */
  zodiac: string;
  charm: number;
  cal: Calendar;
  /** 키(cm)와 몸무게(kg) */
  height: number;
  weight: number;
  /** 아버지, 큐브와의 관계 */
  father: number;
  cube: number;
  diet: string;
  /** 용돈을 준 적이 있는지, 지난 휴식에 감시했는지, 이달에 가출했는지 */
  allowance: boolean;
  watched: boolean;
  away: boolean;
  /** 하복과 동복이 있는지 */
  summer: boolean;
  winter: boolean;
  /** 그린 그림 수와 가장 잘된 그림의 점수 */
  works: number;
  work: number;
  /** 저절로 일어난 일을 알려 준다. 게임만 쓴다. */
  note?: (what: string) => void;
  /** 싸움의 과정을 알려 준다. 게임만 쓴다. */
  tell?: (clash: Clash) => void;
};
export type World = {
  on: boolean;
  life: Life;
  born(p: WorldPlay, zodiac: string, birthMonth: number, extra: (stat: string) => number): void;
  init(p: object): void;
  refresh(p: WorldPlay): void;
  deltas(p: WorldPlay, list: Delta[]): Delta[];
  /** 가진 것과 입은 것의 효과를 다시 계산한다. */
  regear(p: WorldPlay): void;
  open(p: WorldPlay, today: Today, done: Done, buys: boolean): void;
  begin(p: WorldPlay, month: number, value: Value, done: Done, care: number): void;
  end(p: WorldPlay, value: Value, lessons: number): void;
  rest(p: WorldPlay, kind: string, relief: number): void;
  bestRest(p: WorldPlay, value: Value, condition: { sick: boolean; bad: boolean }, relief: number): string;
  /** 지금 입을 수 있는 드레스가 있는지 */
  hasDress(p: WorldPlay): boolean;
  undress(p: WorldPlay): void;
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
