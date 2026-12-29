// 게임 상태와 진행. 화면을 모르며, '현재 상태 + 선택 → 다음 상태'만 계산한다. 수치와 규칙은 engine.ts를 거쳐 시뮬레이션의 것을 쓴다.

import { jester, prince } from '../castle';
import { FULL_BONUS, RESTS, STUDY_NAMES } from '../../wiki/시뮬레이션/실행/life.mjs';
import type { Trip as Goal } from '../../wiki/시뮬레이션/실행/world.mjs';
import { conditionOf, costOf, dies, doneOf, countOf, finish, levelOf, meetable, monthly, relax, reliefOf, successOf, visit, work, JESTER, tieGain, type Condition, type Play } from '../studio/simulate';
import { canSchedule, diets, restKind } from './choices';
import { birth, isSim, life, rules, run, statsOf, thaw, world, type Gains, type Sim, type Stats } from './engine';
import { ADVENTURE, contests, FESTIVAL_MONTH, goalId, goalOf, josa, regionOf, regions, STROLL, TRIP_LOST } from './events';
import { itemOf, items, people, shops, talks, topics, wearKinds } from './places';

export const SLOTS = ['초순', '중순', '하순'];
export const START_AGE = 10;
/** 10세부터 18세까지 8년 */
export const TOTAL_MONTHS = 96;
export const DEAD = 'X01';
export const bloods = ['A', 'B', 'O', 'AB'] as const;

export type Heroine = { name: string; birthMonth: number; birthDay: number; blood: (typeof bloods)[number] };
export type Plan = (string | null)[];
/** 대화·성·마을·수확제·무사수행에서 한 일. who는 만난 상대나 들른 곳 */
type Visit = 'talk' | 'castle' | 'town';
export type Encounter = { month: number; place: Visit | 'festival' | 'trip'; who: string; choice: string; /** 달라진 것 */ got?: string };
/** 일정 한 칸의 결과. days는 열흘 가운데 성공한 날, poor는 돈이 모자라 쉰 것 */
export type Outcome = Gains & { action: string; win: boolean; days?: number; poor?: boolean; text?: string };
/** result가 있으면 할 일을 마치고 집으로 돌아가기 전이다. */
export type Trip = { slot: number; region: string | null; result: Outcome | null };
export type Report = {
  condition: Condition;
  outcomes: Outcome[];
  /** 달이 끝나며 일어난 일 */
  notes: string[];
  /** 식비처럼 달이 끝나며 달라진 것 */
  close?: Gains;
  contest?: Gains & { id: string; way: string; won: boolean; rounds: number };
};
export type Game = {
  heroine: Heroine;
  /** 지난 달 수. 0은 10번째 생일이 있는 달이다. */
  month: number;
  /** 계산에 쓰는 상태(소지금, 능력치, 물건, 인맥 등) */
  sim: Sim;
  /** sim에서 계산한 지금의 능력치와 평가 */
  stats: Stats;
  plan: Plan;
  /** 떠나 있는 무사수행. 일정의 slot번째 칸이며, 돌아와야 달이 넘어간다. */
  trip: Trip | null;
  /** 달마다 한 일정. 수확제가 열리거나 가출한 달은 비어 있다. */
  history: string[][];
  encounters: Encounter[];
  /** 이번 달이 시작할 때 일어난 일 */
  news: string[];
  /** 이번 달에 행상인이 와 있는지 */
  peddler: boolean;
  /** 가장 최근에 보낸(또는 보내고 있는) 달의 결과 */
  report: Report | null;
  /** 엔딩 id. 끝나기 전에는 null */
  ending: string | null;
};

const emptyPlan = (): Plan => SLOTS.map(() => null);
export const daysIn = (month: number) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

/** seed가 같으면 타고난 재능과 앞으로의 운이 같다. */
export function newGame(heroine: Heroine, seed = Math.floor(Math.random() * 2 ** 31)): Game {
  const sim = birth({ month: heroine.birthMonth, day: heroine.birthDay, blood: heroine.blood }, seed);
  return openMonth({
    heroine, month: 0, sim, stats: statsOf(thaw(sim)), plan: emptyPlan(), trip: null,
    history: [], encounters: [], news: [], peddler: false, report: null, ending: null,
  });
}

export const dateOf = ({ heroine }: Game, month: number) => {
  const m = heroine.birthMonth - 1 + month;
  return { year: Math.floor(m / 12) + 1, month: (m % 12) + 1, age: START_AGE + Math.floor(month / 12) };
};
export const isOver = (g: Game) => g.ending !== null;
export const isFestival = (g: Game, month = g.month) => dateOf(g, month).month === FESTIVAL_MONTH;
/** 딸이 집을 나가 이달에는 아무것도 할 수 없는지 */
export const isAway = (g: Game) => g.sim.away && !isFestival(g);
/** 수확제를 빼고 가장 최근에 보낸 달의 일정 */
export const lastPlan = (g: Game) => g.history.findLast((m) => m.length > 0);
export const isPlanned = (g: Game) => g.plan.every((p) => p !== null);

export type Move =
  | { type: 'plan'; slot: number; action: string | null }
  | { type: 'repeat' }
  | { type: 'diet'; diet: string }
  | { type: 'meet'; place: Visit; who: string; choice: string }
  | { type: 'buy' | 'sell' | 'wear' | 'takeOff'; item: string }
  | { type: 'festival'; contest: string; way: string }
  /** 무사수행 중의 선택. 지역이나 목적의 id, 다른 지역을 고르는 BACK, 돌아가는 HOME */
  | { type: 'trip'; choice: string }
  | { type: 'month' };
export const HOME = 'home';
export const BACK = 'back';

/** 계산을 하고 상태에 반영한다. */
function act<T>(g: Game, fn: (p: Play) => T): [game: Game, gains: Gains, result: T] {
  const { sim, stats, gains, result } = run(g.sim, fn);
  return [{ ...g, sim, stats }, gains, result];
}
const ask = <T,>(g: Game, fn: (p: Play) => T): T => fn(thaw(g.sim));

/** 이번 달 몫을 이미 쓴 만남. 대화는 한 번, 성은 누구든 한 명, 마을은 가게마다 한 번이다. */
export const metThisMonth = (g: Game, place: Visit, who: string) =>
  g.encounters.findLast((e) => e.month === g.month && e.place === place && (place === 'castle' || e.who === who));
const seat = (who: string) => meetable.indexOf(people.find((p) => p.id === who)?.label ?? '');
/** 성의 인물을 만나는 데 모자란 조건. 갖췄으면 undefined */
export function lacksToMeet(g: Game, who: string): string | undefined {
  const i = seat(who);
  if (meetable[i] === prince.name) return dateOf(g, g.month).month === prince.month ? undefined : `${prince.month}월에만`;
  const [stat, need] = meetable[i] === jester.name ? ['화술', rules.config.castle.jester.speech] : ['예의범절', rules.people[i]?.manners ?? Infinity];
  return g.stats[stat] >= need ? undefined : `${stat} ${need} 이상`;
}
/** 인맥을 주는 인물에게서 지금까지 얻은 인맥과 한도 */
export function tiesWith(g: Game, who: string): string | undefined {
  const i = seat(who);
  return i < JESTER ? `인맥 ${g.sim.ties[i]}/${rules.people[i].total}` : undefined;
}
export const TALK_TO = 'daughter';
const isEncounter = ({ place, who, choice }: Pick<Encounter, 'place' | 'who' | 'choice'>) =>
  place === 'talk' ? who === TALK_TO && talks.some((t) => t.id === choice)
    : place === 'castle' ? people.some((p) => p.id === who) && topics.some((t) => t.id === choice)
      : place === 'town' ? !!shops.find((s) => s.id === who)?.services?.some((x) => x.id === choice)
        : place === 'festival' ? contests.some((c) => c.id === who && c.ways.some((w) => w.id === choice))
          : place === 'trip' && regions.some((r) => r.id === who) && typeof choice === 'string';
const meet = (g: Game, place: Encounter['place'], who: string, choice: string, got?: string): Game =>
  ({ ...g, encounters: [...g.encounters, { month: g.month, place, who, choice, ...(got && { got }) }] });

// ── 물건 ──
export const owns = (g: Game, id: string) => (id === '하복' ? g.sim.summer : id === '동복' ? g.sim.winter : g.sim.items[id] > 0);
export const isWorn = (g: Game, id: string) => Object.values(g.sim.worn).includes(id);
/** 인맥 할인을 적용한 값. 계절 옷은 깎아 주지 않는다. */
export const priceOf = (g: Game, id: string): number => {
  const { price = 0, kind, peddler } = itemOf(id);
  return kind === '계절' || peddler ? price : price * ask(g, (p) => world.discount(p));
};
/** 못 하는 이유. 할 수 있으면 undefined */
export const whyNotBuy = (g: Game, id: string): string | undefined => {
  if (owns(g, id) && (itemOf(id).kind === '계절' || !ask(g, (p) => world.canHold(p, id)))) return '가지고 있음';
  return g.sim.gold < priceOf(g, id) ? '소지금 부족' : undefined;
};
export const whyNotWear = (g: Game, id: string) =>
  ((itemOf(id).age ?? 0) > dateOf(g, g.month).age ? `${itemOf(id).age}세부터` : ask(g, (p) => world.oldEnough(p, id)) ? undefined : '몸에 맞지 않음');
export const sellPrice = (id: string) => Math.floor((itemOf(id).price ?? 0) / 2);
/** 이 행동을 할 때 드는 돈(−)이나 열흘을 모두 성공하면 버는 돈(+). 교육비에는 인맥 할인을 적용한다. */
export const goldOf = (g: Game, action: string): number => {
  const kind = restKind(action);
  if (kind) return ask(g, (p) => life.restOf(p, kind, reliefOf(rules)).gold);
  const move = rules.moves.find((m) => m.name === action);
  return move ? ask(g, (p) => costOf(rules, p, move) * (move.gold > 0 ? FULL_BONUS : 1)) : 0;
};
/** 교육의 단계나 일당의 단계 */
export const levelName = (g: Game, action: string): string | undefined => {
  const move = rules.moves.find((m) => m.name === action);
  if (!move?.gold) return undefined;
  const level = ask(g, (p) => levelOf(p, move));
  return move.job ? `일당 ${level + 1}단계` : STUDY_NAMES[level];
};

/** 이 일정을 고를 수 없는 이유. 고를 수 있으면 undefined */
const when: Record<string, string> = { well: '건강할 때만', sick: '아플 때만', bad: '비뚤어졌을 때만' };
export const whyNotPlan = (g: Game, action: string): string | undefined => {
  const kind = restKind(action);
  if (kind) return RESTS[kind].when === life.stateOf(conditionNow(g)) ? undefined : when[RESTS[kind].when];
  const move = rules.moves.find((m) => m.name === action);
  if (!move) return undefined;
  if (dateOf(g, g.month).age < move.age) return `${move.age}세부터`;
  if (ask(g, (p) => life.barred(p, action))) return '행실 때문에 받아 주지 않음';
  const lacks = Object.entries(rules.config.actions[action].need ?? {}).filter(([stat, n]) => g.stats[stat] < n);
  return lacks.length ? `${lacks.map(([stat, n]) => `${stat} ${n}`).join(', ')} 필요` : undefined;
};
/** 지금 하면 하루하루 성공할 확률(%). 휴식과 무사수행에는 없다. */
export const oddsOf = (g: Game, action: string): number | undefined => {
  const move = rules.moves.find((m) => m.name === action);
  return move && ask(g, (p) => successOf(rules, p, move, conditionOf(rules, p)));
};

// ── 한 달 ──
/** 달이 시작할 때 저절로 일어나는 일 */
function openMonth(g: Game): Game {
  const { month, age } = dateOf(g, g.month);
  const festivals = Array.from({ length: g.month + 1 }, (_, m) => m).filter((m) => isFestival(g, m)).length;
  const [next, gains, peddler] = act(g, (p) => {
    // 수확제가 열리는 달은 세지 않는다. 시뮬레이션의 달 번호와 같다.
    p.month = Math.max(1, g.month + 1 - festivals);
    p.age = age;
    // 가출했더라도 수확제에는 돌아온다.
    if (isFestival(g)) p.away = false;
    // 첫 달에는 계절 옷을 살 틈이 없었으므로 더위와 추위를 겪지 않는다.
    world.open(p, { birthday: g.month > 0 && g.month % 12 === 0, summer: g.month > 0 && month === 8, winter: g.month > 0 && month === 2, newYear: month === 1, father: month === 3, festival: isFestival(g) }, doneOf(rules, p), false);
    return !isFestival(g) && !p.away && world.peddlerComes(p);
  });
  return { ...next, news: gains.notes, peddler };
}
function nextMonth(g: Game, done: string[], ending: string | null): Game {
  const next = { ...g, month: g.month + 1, plan: emptyPlan(), trip: null, history: [...g.history, done], news: [], peddler: false };
  if (ending) return { ...next, ending };
  return next.month >= TOTAL_MONTHS ? { ...next, ending: ask(next, (p) => finish(rules, p)) } : openMonth(next);
}
/** 돈이 없을 때 쉬는 방법 */
const freeRest: Record<string, string> = { well: 'free', sick: 'nurse', bad: 'watch' };
/** 일정의 from번째 칸부터 한다. 무사수행을 만나면 멈추고, 끝까지 하면 달을 마친다. */
function goOn(g: Game, from: number): Game {
  if (from >= SLOTS.length) {
    const [next, gains, dead] = act(g, (p) => {
      monthly(rules, p);
      world.paint(p, countOf(rules, p, '미술 교육'));
      life.close(p);
      return dies(rules, p);
    });
    return nextMonth({ ...next, report: { ...g.report!, notes: gains.notes, close: { ...gains, notes: [] } } }, isAway(g) ? [] : (g.plan as string[]), dead ? DEAD : null);
  }
  const action = g.plan[from]!;
  if (action === ADVENTURE) return { ...g, trip: { slot: from, region: null, result: null } };
  const [next, gains, how] = act(g, (p) => {
    const pick = rules.moves.findIndex((m) => m.name === action);
    const kind = restKind(action);
    const cost = kind ? life.restOf(p, kind, reliefOf(rules)).gold : Math.min(0, costOf(rules, p, rules.moves[pick]));
    const poor = p.gold + cost < 0;
    if (kind || poor) { relax(rules, p, kind && !poor ? kind : freeRest[life.stateOf(g.report!.condition)]); return { win: true, poor }; }
    const days = work(rules, p, pick, g.report!.condition);
    return { win: days > 0, days, poor };
  });
  return goOn(report(next, { action, ...how, ...gains }), from + 1);
}
const report = (g: Game, outcome: Outcome): Game => ({ ...g, report: { ...g.report!, outcomes: [...g.report!.outcomes, outcome] } });

/** 그 지역에서 지금 노릴 수 있는 것 */
export const goalsIn = (g: Game, region: string): Goal[] => ask(g, (p) => world.tripOptions(p, true)).filter((t) => t.region === regionOf(region)!.index);
function travel(g: Game, trip: Trip, choice: string): Game {
  if (trip.result) return choice === HOME ? goOn(report({ ...g, trip: null }, trip.result), trip.slot + 1) : g;
  const region = regionOf(trip.region);
  if (!region) return regionOf(choice) ? { ...g, trip: { ...trip, region: choice } } : g;
  if (choice === BACK) return { ...g, trip: { ...trip, region: null } };
  const back = (from: Game, result: Outcome) => meet({ ...from, trip: { ...trip, result } }, 'trip', region.id, choice);
  if (choice === STROLL) return back(g, { action: ADVENTURE, win: true, gold: 0, changes: [], items: [], notes: [], text: region.views[(g.month + trip.slot) % region.views.length] });
  const goal = goalsIn(g, region.id).find((t) => goalId(t) === choice);
  if (!goal) return g;
  const [next, gains, win] = act(g, (p) => world.travel(p, goal));
  return back(next, { action: ADVENTURE, win, ...gains, text: win ? goalOf(goal).win : TRIP_LOST });
}

// ── 수확제 ──
/** 우승할 확률. 구경에는 없다. */
export const contestOdds = (g: Game, id: string): number | undefined => {
  const index = contests.find((c) => c.id === id)?.index;
  return index === undefined ? undefined : ask(g, (p) => world.contestOf(p, index).chance);
};
export const whyNotJoin = (g: Game, id: string): string | undefined =>
  id === 'ball' && !ask(g, (p) => world.hasDress(p)) ? '입을 드레스가 없음'
    : id === 'painting' && !g.sim.works ? '낼 그림이 없음' : undefined;

// ── 대화와 시설 ──
const serviceOf = (shop: string, id: string) => shops.find((s) => s.id === shop)?.services?.find((s) => s.id === id);
export const allowance = (g: Game) => ask(g, (p) => life.allowanceOf(p));
export const whyNotTalk = (g: Game, id: string) => (id === 'allowance' && g.sim.gold < allowance(g) ? '소지금 부족' : undefined);
export const costOfUse = (g: Game, use: string) => ask(g, (p) => life.costOfFacility(p, use));
export const whyNotUse = (g: Game, use: string): string | undefined =>
  (!ask(g, (p) => life.canUse(p, use)) ? '아픈 곳이 없음' : g.sim.gold < costOfUse(g, use) ? '소지금 부족' : undefined);

export function step(g: Game, move: Move): Game {
  if (isOver(g)) return g;
  if (move.type === 'trip') return g.trip ? travel(g, g.trip, move.choice) : g;
  if (g.trip) return g;
  switch (move.type) {
    case 'plan':
      if (isFestival(g) || isAway(g) || (move.action !== null && (!canSchedule(move.action) || whyNotPlan(g, move.action)))) return g;
      return { ...g, plan: g.plan.map((p, i) => (i === move.slot ? move.action : p)) };
    case 'repeat': {
      const last = lastPlan(g);
      return last && !isFestival(g) && !isAway(g) ? { ...g, plan: last.map((a) => (whyNotPlan(g, a) ? null : a)) } : g;
    }
    case 'diet':
      return diets.some((d) => d.id === move.diet) ? act(g, (p) => { p.diet = move.diet; })[0] : g;
    case 'meet': {
      if (isAway(g) || !isEncounter(move) || metThisMonth(g, move.place, move.who)) return g;
      if (move.place !== 'castle') {
        const use = move.place === 'town' ? serviceOf(move.who, move.choice)?.use : undefined;
        if (move.place === 'talk' ? whyNotTalk(g, move.choice) : use && whyNotUse(g, use)) return g;
        if (move.place === 'town' && !use) return meet(g, 'town', move.who, move.choice);
        const [next, gains] = act(g, (p) => (use ? life.facility(p, use) : life.talk(p, move.choice)));
        return meet(next, move.place, move.who, move.choice, gainsText(gains) || '달라진 것 없음');
      }
      // 계산과 같이 수확제가 열리는 달에는 왕궁에 가지 않는다.
      if (isFestival(g) || lacksToMeet(g, move.who)) return g;
      const i = seat(move.who);
      const [next, { changes, items: got }, ties] = act(g, (p) => {
        const n = i < JESTER ? tieGain(rules, p, i) : undefined;
        visit(rules, p, i);
        return n;
      });
      const told = [ties !== undefined && (ties ? `인맥 +${ties}` : '인맥이 더 오르지 않습니다'), ...changesText(changes), ...got.map((n) => josa(`${n}을(를) 받았습니다`))];
      return meet(next, 'castle', move.who, move.choice, told.filter(Boolean).join(', '));
    }
    case 'buy': {
      const item = items.find((i) => i.id === move.item);
      if (!item?.price || (item.peddler && !g.peddler) || whyNotBuy(g, item.id)) return g;
      const price = priceOf(g, item.id);
      const [next] = act(g, (p) => {
        p.gold -= price;
        if (item.id === '하복') p.summer = true;
        else if (item.id === '동복') p.winter = true;
        else world.gain(p, item.id);
      });
      return item.peddler ? { ...next, peddler: false } : next;
    }
    case 'sell':
      if (!owns(g, move.item) || isWorn(g, move.item) || !itemOf(move.item).sellable) return g;
      return act(g, (p) => {
        p.gold += sellPrice(move.item);
        if (--p.items[move.item] <= 0) delete p.items[move.item];
        world.regear(p);
      })[0];
    case 'wear': {
      const kind = wearKinds.find((k) => k === items.find((i) => i.id === move.item)?.kind);
      if (!kind || !owns(g, move.item) || whyNotWear(g, move.item)) return g;
      return act(g, (p) => { p.worn[kind] = move.item; world.regear(p); })[0];
    }
    case 'takeOff':
      if (!isWorn(g, move.item)) return g;
      return act(g, (p) => { delete p.worn[itemOf(move.item).kind]; world.regear(p); })[0];
    case 'festival': {
      const joined = { place: 'festival', who: move.contest, choice: move.way } as const;
      if (!isFestival(g) || !isEncounter(joined) || whyNotJoin(g, move.contest)) return g;
      const { index } = contests.find((c) => c.id === move.contest)!;
      const [next, gains, result] = act(g, (p) => (index === undefined ? { won: false, rounds: 0 } : world.compete(p, index)));
      const contest = { id: move.contest, way: move.way, ...result, ...gains };
      return nextMonth({ ...meet(next, 'festival', move.contest, move.way), report: { condition: { sick: false, bad: false }, outcomes: [], notes: [], contest } }, [], null);
    }
    case 'month':
      if ((!isPlanned(g) && !isAway(g)) || isFestival(g)) return g;
      return goOn({ ...g, report: { condition: conditionNow(g), outcomes: [], notes: [] } }, isAway(g) ? SLOTS.length : 0);
  }
}
export const conditionNow = (g: Game): Condition => ask(g, (p) => conditionOf(rules, p));
export const changesText = (changes: Gains['changes']) => changes.map(([name, n]) => `${name} ${n > 0 ? '+' : '−'}${Math.abs(n)}`);

/** 달라진 것을 한 줄로 */
export const gainsText = ({ gold, changes, items: got }: Gains) =>
  [gold ? `${gold > 0 ? '+' : '−'}${Math.abs(gold).toLocaleString()}G` : '', ...changesText(changes), ...got.map((n) => josa(`${n}을(를) 얻음`))].filter(Boolean).join(', ');

const STORAGE = 'princess-game-3';
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const within = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const isTexts = (x: unknown): x is string[] => Array.isArray(x) && x.every((t) => typeof t === 'string');
const isGains = (x: unknown) => isObject(x) && within(x.gold, -Infinity, Infinity) && isTexts(x.items) && isTexts(x.notes)
  && (x.fights === undefined || (Array.isArray(x.fights) && x.fights.every((f) => isObject(f) && typeof f.foe === 'string' && typeof f.how === 'string' && Array.isArray(f.log))))
  && Array.isArray(x.changes) && x.changes.every((c) => Array.isArray(c) && typeof c[0] === 'string' && typeof c[1] === 'number');
const isOutcome = (x: unknown) => isObject(x) && canSchedule(x.action) && typeof x.win === 'boolean' && isGains(x);
const isReport = (x: unknown) => isObject(x) && isObject(x.condition) && Array.isArray(x.outcomes) && x.outcomes.every(isOutcome) && isTexts(x.notes) && (x.close === undefined || isGains(x.close))
  && (x.contest === undefined || (isObject(x.contest) && isGains(x.contest) && isEncounter({ place: 'festival', who: x.contest.id as string, choice: x.contest.way as string })));

/** 저장된 값이 조금이라도 어긋나면 쓰지 않는다. 능력치는 계산 상태에서 다시 구한다. */
export function restore(raw: unknown): Game | null {
  if (!isObject(raw) || !isObject(raw.heroine)) return null;
  const { heroine: h, plan, history, month, sim, encounters, trip, news, report, ending } = raw;
  const whole = (x: unknown, min: number, max: number) => within(x, min, max) && Number.isInteger(x);
  const ok = typeof h.name === 'string' && h.name.trim() !== ''
    && whole(h.birthMonth, 1, 12) && whole(h.birthDay, 1, daysIn(h.birthMonth as number)) && bloods.some((b) => b === h.blood)
    && whole(month, 0, TOTAL_MONTHS) && isSim(sim) && Object.keys(sim.items).every((n) => items.some((i) => i.id === n))
    && Array.isArray(plan) && plan.length === SLOTS.length && plan.every((p) => p === null || canSchedule(p))
    && Array.isArray(history) && history.length === month
    && history.every((m) => Array.isArray(m) && (m.length === SLOTS.length || m.length === 0) && m.every(canSchedule))
    && (report === null ? month === 0 && trip === null : isReport(report))
    && (trip === null || (isObject(trip) && plan.every(canSchedule) && plan[trip.slot as number] === ADVENTURE
      && (trip.result === null || isOutcome(trip.result)) && (trip.region === null ? trip.result === null : regions.some((r) => r.id === trip.region))))
    && Array.isArray(encounters) && encounters.every((e) => isObject(e) && whole(e.month, 0, month as number) && isEncounter(e as Encounter))
    && isTexts(news) && typeof raw.peddler === 'boolean'
    && (ending === null ? (month as number) < TOTAL_MONTHS : typeof ending === 'string');
  return ok ? { ...(raw as unknown as Game), stats: statsOf(thaw(sim as Sim)) } : null;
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
