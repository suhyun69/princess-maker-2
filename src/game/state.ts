// 게임 상태와 진행. 화면을 모르며, '현재 상태 + 선택 → 다음 상태'만 계산한다.

import { courtiers, jester, prince } from '../castle';
import { defaultConfig } from '../studio/config';
import { canSchedule, diets, type DietId } from './choices';
import { applyAction, applyEncounter, applyMonth, canPay, CASTLE_LOCKS, pay } from './effects';
import { ADVENTURE, contests, FESTIVAL_MONTH, foeChoices, regionOf, regions, roamChoices, TRIP_TURNS } from './events';
import { dresses, FIRST_CLOTHES, itemOf, items, people, shops, talks, topics, wearSlots, type WearSlot } from './places';

export const SLOTS = ['초순', '중순', '하순'];
export const START_AGE = 10;
/** 10세부터 18세까지 8년 */
export const TOTAL_MONTHS = 96;
export const bloods = ['A', 'B', 'O', 'AB'] as const;

export type Heroine = { name: string; birthMonth: number; birthDay: number; blood: (typeof bloods)[number] };
export type Plan = (string | null)[];
/** 대화·성·마을·수확제·무사수행에서 한 일. who는 만난 상대나 들른 곳 */
type Visit = 'talk' | 'castle' | 'town';
export type Encounter = { month: number; place: Visit | 'festival' | 'trip'; who: string; choice: string };
/** size: 옷을 지은 호수. 몸이 더 자라면 입을 수 없다. */
export type Owned = { id: string; size?: number };
export type Trip = { slot: number; region: string | null; turn: number; foe: string | null; said: string };
export type Game = {
  heroine: Heroine;
  /** 지난 달 수. 0은 10번째 생일이 있는 달이다. */
  month: number;
  gold: number;
  stats: Record<string, number>;
  /** cm, kg */
  body: { height: number; weight: number };
  diet: DietId;
  plan: Plan;
  /** 떠나 있는 무사수행. 일정의 slot번째 칸이며, 돌아와야 달이 넘어간다. */
  trip: Trip | null;
  /** 달마다 한 일정. 수확제가 열린 달은 비어 있다. 나중에 엔딩 판정(근무·교육 횟수)에 쓴다. */
  history: string[][];
  encounters: Encounter[];
  owned: Owned[];
  /** 몸에 걸친 것. 옷은 늘 하나를 입는다. */
  worn: Partial<Record<WearSlot, string>>;
};

const emptyPlan = (): Plan => SLOTS.map(() => null);
export const daysIn = (month: number) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

const firstBelongings = (): Pick<Game, 'encounters' | 'owned' | 'worn' | 'trip'> => ({ trip: null, encounters: [], owned: [{ id: FIRST_CLOTHES, size: 140 }], worn: { 옷: FIRST_CLOTHES } });

export const newGame = (heroine: Heroine): Game => ({
  ...firstBelongings(), heroine, month: 0, gold: defaultConfig.rules.startGold, stats: { ...defaultConfig.start },
  body: { height: 138, weight: 33 }, diet: 'normal', plan: emptyPlan(), history: [],
});

export const dateOf = ({ heroine }: Game, month: number) => {
  const m = heroine.birthMonth - 1 + month;
  return { year: Math.floor(m / 12) + 1, month: (m % 12) + 1, age: START_AGE + Math.floor(month / 12) };
};
export const isOver = (g: Game) => g.month >= TOTAL_MONTHS;
export const isFestival = (g: Game, month = g.month) => dateOf(g, month).month === FESTIVAL_MONTH;
/** 수확제를 빼고 가장 최근에 보낸 달의 일정 */
export const lastPlan = (g: Game) => g.history.findLast((m) => m.length > 0);
export const isPlanned = (g: Game) => g.plan.every((p) => p !== null);

export type Move =
  | { type: 'plan'; slot: number; action: string | null }
  | { type: 'repeat' }
  | { type: 'diet'; diet: DietId }
  | { type: 'meet'; place: Visit; who: string; choice: string }
  | { type: 'buy' | 'sell' | 'wear' | 'takeOff'; item: string }
  | { type: 'festival'; contest: string; way: string }
  /** 무사수행 중의 선택. 지역, 움직임, 상대를 대하는 방법의 id */
  | { type: 'trip'; choice: string }
  | { type: 'month' };

/** 이번 달 몫을 이미 쓴 만남. 대화는 한 번, 성은 누구든 한 명, 마을은 가게마다 한 번이다. */
export const metThisMonth = (g: Game, place: Visit, who: string) =>
  g.encounters.findLast((e) => e.month === g.month && e.place === place && (place === 'castle' || e.who === who));
/** 성의 인물을 만나는 데 모자란 조건. 갖췄으면 undefined */
export function lacksToMeet(g: Game, who: string): string | undefined {
  const name = people.find((p) => p.id === who)?.label;
  if (name === prince.name) return dateOf(g, g.month).month === prince.month ? undefined : `${prince.month}월에만`;
  const [stat, need] = name === jester.name ? ['화술', jester.speech] : ['예의범절', courtiers.find((c) => c.name === name)?.manners ?? Infinity];
  return g.stats[stat] >= need ? undefined : `${stat} ${need} 이상`;
}
export const TALK_TO = 'daughter';
const serviceOf = (shop: string, id: string) => shops.find((s) => s.id === shop)?.services?.find((x) => x.id === id);
const isEncounter = ({ place, who, choice }: Pick<Encounter, 'place' | 'who' | 'choice'>) =>
  place === 'talk' ? who === TALK_TO && talks.some((t) => t.id === choice)
    : place === 'castle' ? people.some((p) => p.id === who) && topics.some((t) => t.id === choice)
      : place === 'town' ? !!serviceOf(who, choice)
        : place === 'festival' ? contests.some((c) => c.id === who && c.ways.some((w) => w.id === choice))
          : place === 'trip' && (choice === DEPART ? !!regionOf(who) : regions.some((r) => r.foes.some((f) => f.id === who)) && foeChoices.some((f) => f.id === choice));
/** 무사수행을 떠난 기록 */
const DEPART = 'depart';

const owns = (g: Game, id: string) => g.owned.find((o) => o.id === id);
const isWorn = (g: Game, id: string) => Object.values(g.worn).includes(id);
/** 못 하는 이유. 할 수 있으면 undefined */
export const whyNotBuy = (g: Game, id: string) => (owns(g, id) && !outgrown(g, id) ? '가지고 있음' : canPay(g, itemOf(id).price) ? undefined : '소지금 부족');
export const outgrown = (g: Game, id: string) => (owns(g, id)?.size ?? Infinity) < bodyOf(g).size;
export const whyNotJoin = (g: Game, contest: string) =>
  contests.find((c) => c.id === contest)?.dress && (!dresses.includes(g.worn.옷 ?? '') || outgrown(g, g.worn.옷!)) ? '드레스를 입어야 함' : undefined;
export const sellPrice = (id: string) => Math.floor(itemOf(id).price / 2);

/** 한 달을 마치고 다음 달로 넘긴다. */
function endMonth(g: Game, done: string[]): Game {
  const after = applyMonth(done.reduce(applyAction, g));
  return { ...after, month: g.month + 1, plan: emptyPlan(), trip: null, history: [...g.history, done] };
}
/** from번째 칸부터 다음 무사수행을 찾아 떠난다. 없으면 달을 마친다. */
function goOn(g: Game, from: number): Game {
  const slot = g.plan.indexOf(ADVENTURE, from);
  return slot < 0 ? endMonth(g, g.plan as string[]) : { ...g, trip: { slot, region: null, turn: 0, foe: null, said: '' } };
}
const meet = (g: Game, place: Encounter['place'], who: string, choice: string): Game => {
  const encounter: Encounter = { month: g.month, place, who, choice };
  return applyEncounter({ ...g, encounters: [...g.encounters, encounter] }, encounter);
};
/** 같은 때 같은 곳이면 늘 같은 값(0 이상 1 미만). 다시 불러와도 만나는 상대가 바뀌지 않는다. */
function chance(...keys: (string | number)[]): number {
  let h = 2166136261;
  for (const c of keys.join('|')) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

function travel(g: Game, trip: Trip, choice: string): Game {
  const on = (change: Partial<Trip>, from = g): Game => ({ ...from, trip: { ...trip, ...change } });
  const region = regionOf(trip.region);
  if (!region) {
    const to = regionOf(choice);
    return to ? on({ region: to.id, said: to.arrive }, meet(g, 'trip', to.id, DEPART)) : g;
  }
  const foe = region.foes.find((f) => f.id === trip.foe);
  if (foe) {
    const how = foeChoices.find((f) => f.id === choice)?.id;
    if (!how) return g;
    // 승패는 능력치를 붙일 때 정한다.
    const said = { fight: `${foe.name}: 한바탕 맞붙은 끝에 서로 물러섰습니다.`, talk: foe.talk, flee: `${foe.name}: 눈치채지 못하게 멀리 돌아갔습니다.` }[how];
    return on({ foe: null, said }, meet(g, 'trip', foe.id, how));
  }
  const how = roamChoices.find((r) => r.id === choice)?.id;
  if (how === 'home') return goOn({ ...g, trip: null }, trip.slot + 1);
  if (!how || trip.turn >= TRIP_TURNS) return g;
  const roll = (what: string) => chance(g.heroine.name, g.month, trip.slot, region.id, trip.turn, what);
  const oneOf = <T,>(list: T[], what: string) => list[Math.floor(roll(what) * list.length)];
  const turn = trip.turn + 1;
  if (how === 'camp') return on({ turn, said: '모닥불 앞에서 밤을 보냈습니다. 별이 가득합니다.' });
  if (how === 'search') return on({ turn, said: oneOf(region.finds, 'find') });
  if (roll('meet') < 0.6) {
    const next = oneOf(region.foes, 'foe');
    return on({ turn, foe: next.id, said: next.appear });
  }
  return on({ turn, said: oneOf(region.views, 'view') });
}

export function step(g: Game, move: Move): Game {
  if (isOver(g)) return g;
  if (move.type === 'trip') return g.trip ? travel(g, g.trip, move.choice) : g;
  if (g.trip) return g;
  switch (move.type) {
    case 'plan':
      if (isFestival(g) || (move.action !== null && !canSchedule(move.action))) return g;
      return { ...g, plan: g.plan.map((p, i) => (i === move.slot ? move.action : p)) };
    case 'repeat': {
      const last = lastPlan(g);
      return last && !isFestival(g) ? { ...g, plan: [...last] } : g;
    }
    case 'diet':
      return { ...g, diet: move.diet };
    case 'meet': {
      if (!isEncounter(move) || metThisMonth(g, move.place, move.who)) return g;
      if (CASTLE_LOCKS && move.place === 'castle' && lacksToMeet(g, move.who)) return g;
      const price = move.place === 'town' ? serviceOf(move.who, move.choice)!.price : 0;
      if (!canPay(g, price)) return g;
      return meet(pay(g, price), move.place, move.who, move.choice);
    }
    case 'buy': {
      const item = items.find((i) => i.id === move.item);
      if (!item || whyNotBuy(g, item.id)) return g;
      // 작아진 옷을 다시 사면 새 치수로 바꾼다.
      const bought: Owned = item.slot === '옷' ? { id: item.id, size: bodyOf(g).size } : { id: item.id };
      return { ...pay(g, item.price), owned: [...g.owned.filter((o) => o.id !== item.id), bought] };
    }
    case 'sell':
      if (!owns(g, move.item) || isWorn(g, move.item)) return g;
      return { ...pay(g, -sellPrice(move.item)), owned: g.owned.filter((o) => o.id !== move.item) };
    case 'wear':
      if (!owns(g, move.item) || outgrown(g, move.item)) return g;
      return { ...g, worn: { ...g.worn, [itemOf(move.item).slot]: move.item } };
    case 'takeOff': {
      if (!isWorn(g, move.item) || itemOf(move.item).slot === '옷') return g;
      const { [itemOf(move.item).slot]: _, ...worn } = g.worn;
      return { ...g, worn };
    }
    case 'festival': {
      const joined = { place: 'festival', who: move.contest, choice: move.way } as const;
      if (!isFestival(g) || !isEncounter(joined) || whyNotJoin(g, move.contest)) return g;
      return endMonth(meet(g, 'festival', move.contest, move.way), []);
    }
    case 'month':
      return isPlanned(g) && !isFestival(g) ? goOn(g, 0) : g;
  }
}

/** 키에 견준 몸무게로 정한다. 자라는 나이라 기준도 나이에 따라 올라간다(임의로 정한 값). */
export function bodyOf(g: Game) {
  const { height, weight } = g.body;
  const years = Math.min(g.month, TOTAL_MONTHS) / 12;
  const index = weight / (height / 100) ** 2;
  const shape = index < 14 + years * 0.45 ? '마름' : index > 20.5 + years * 0.5 ? '통통' : '보통';
  /** 옷 사이즈는 키를 10cm 단위로 올린 호수이고, 통통하면 한 치수 크게 입는다. */
  return { height, weight, shape, size: Math.ceil(height / 10) * 10 + (shape === '통통' ? 10 : 0) };
}

const STORAGE = 'princess-game';
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const within = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;

/** 저장된 값이 조금이라도 어긋나면 쓰지 않는다. */
export function restore(saved: unknown): Game | null {
  // 1단계에서 저장한 기록에는 만남과 소지품이 없다.
  const raw = isObject(saved) ? { ...firstBelongings(), ...saved } : saved;
  if (!isObject(raw) || !isObject(raw.heroine) || !isObject(raw.stats) || !isObject(raw.body)) return null;
  const { heroine: h, stats, body, plan, history, month, gold, diet, encounters, owned, worn, trip } = raw;
  const whole = (x: unknown, min: number, max: number) => within(x, min, max) && Number.isInteger(x);
  const ok = typeof h.name === 'string' && h.name.trim() !== ''
    && whole(h.birthMonth, 1, 12) && whole(h.birthDay, 1, daysIn(h.birthMonth as number)) && bloods.some((b) => b === h.blood)
    && whole(month, 0, TOTAL_MONTHS) && within(gold, 0, Infinity)
    && Object.keys(defaultConfig.start).every((k) => within(stats[k], 0, Infinity))
    && within(body.height, 50, 250) && within(body.weight, 10, 200)
    && diets.some((d) => d.id === diet)
    && Array.isArray(plan) && plan.length === SLOTS.length && plan.every((p) => p === null || canSchedule(p))
    && Array.isArray(history) && history.length === month
    && history.every((m) => Array.isArray(m) && (m.length === SLOTS.length || m.length === 0) && m.every(canSchedule))
    && (trip === null || (isObject(trip) && plan.every(canSchedule) && plan[trip.slot as number] === ADVENTURE && whole(trip.turn, 0, TRIP_TURNS)
      && typeof trip.said === 'string' && (trip.region === null ? trip.foe === null : regions.some((r) => r.id === trip.region && (trip.foe === null || r.foes.some((f) => f.id === trip.foe))))))
    && Array.isArray(encounters) && encounters.every((e) => isObject(e) && whole(e.month, 0, month as number) && isEncounter(e as Encounter))
    && Array.isArray(owned) && new Set(owned.map((o) => o?.id)).size === owned.length
    && owned.every((o) => isObject(o) && items.some((i) => i.id === o.id && (i.slot === '옷' ? within(o.size, 50, 300) : o.size === undefined)))
    && isObject(worn) && worn.옷 !== undefined
    && Object.entries(worn).every(([slot, id]) => wearSlots.some((s) => s === slot) && owned.some((o) => o.id === id) && itemOf(id as string).slot === slot);
  return ok ? (raw as unknown as Game) : null;
}

export function load(): Game | null {
  try { return restore(JSON.parse(localStorage.getItem(STORAGE) ?? 'null')); } catch { return null; }
}
/** 저장하지 못하면 false */
export function save(g: Game | null): boolean {
  try {
    if (g) localStorage.setItem(STORAGE, JSON.stringify(g));
    else localStorage.removeItem(STORAGE);
    return true;
  } catch { return false; }
}
