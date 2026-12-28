import { courtiers, jester, prince, PRINCESS_BOND, TIES_MAX, TIES_START } from '../castle';
import { endingGroups } from '../endings';
import { reputationSkills } from '../stats';
import { allReputations, allStats, bloodTypes, MONTHS, playerTypes, REST, type Config } from './config';
import { judge } from './judge';
import { CONTESTS, createWorld, type Trip, type Value, type World, type WorldPlay } from '../../wiki/시뮬레이션/실행/world.mjs';

export type Result = {
  runs: number;
  /** 엔딩 id → 횟수 */
  endings: Record<string, number>;
  /** 플레이어 유형 → 엔딩 그룹 key → 횟수 */
  byType: Record<string, Record<string, number>>;
  typeRuns: Record<string, number>;
  /** 행동 → 고른 횟수, 성공 횟수 */
  actions: Record<string, { tries: number; wins: number }>;
  /** 살아 있는 플레이어의 달별 평균. 0번은 시작 시점이다. */
  monthly: { reputations: Record<string, number>; ties: number; stress: number; health: number; alive: number }[];
  /** 살아 있던 달 가운데 질병·불량이었던 비율 */
  sickRate: number;
  badRate: number;
  castle: {
    /** 인물 → 만난 횟수의 합, 얻은 인맥의 합, 한 번이라도 만난 사람 수, 누적 한도를 채운 사람 수 */
    people: Record<string, { visits: number; ties: number; met: number; full: number }>;
    /** 하프를 얻은 사람 수, 왕자와의 관계가 프린세스 기준에 닿은 사람 수 */
    harp: number;
    bond: number;
  };
  /** 아이템과 이벤트. 무사수행은 횟수의 합, 나머지는 겪은 사람 수나 횟수의 합이다. */
  world: { trips: number; kinds: Record<string, { tries: number; wins: number }>; contests: Record<string, number>; items: Record<string, number> };
};

export const groupOfEnding: Record<string, string> = Object.fromEntries(
  endingGroups.flatMap((g) => g.endings.map((e) => [e.id, g.key])),
);

/** mulberry32. 플레이마다 시드를 고정해 수치만 바꾼 결과를 서로 비교할 수 있게 한다. */
export function random(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const skills = new Set(Object.values(reputationSkills).flat());

/** 능력치·기술 다음에 평가를 둔 순서. 계산은 이 순서의 배열로 한다. */
export const quantities = [...allStats, ...allReputations];
export const indexOf = Object.fromEntries(quantities.map((q, i) => [q, i]));
export const REPUTATION_AT = allStats.length;
const STRESS = indexOf.스트레스;
const HEALTH = indexOf.체력;
const MORALITY = indexOf.도덕성;
const FAITH = indexOf.신앙심;

type Move = {
  name: string; gold: number; stress: number;
  /** 배열 위치와 변화량(증가 배율까지 반영) */
  at: number[]; by: number[];
  /** 근무라면 이력에 남는 이름과 가중치 */
  job: string | null; jobWeight: number;
};
export type Compiled = {
  config: Config;
  moves: Move[];
  rest: Move;
  /** 배열 위치별 상한 */
  max: number[];
  /** 기술의 배열 위치 → 그 기술이 속한 평가의 순번. 기술이 아니면 -1 */
  reputationOf: number[];
  /** 인맥을 주는 인물. 순번은 courtiers와 같다. */
  people: { from: number; manners: number; per: number; once: number; total: number }[];
  world: World;
};

/** 왕궁에서 만날 사람의 순번. 인맥을 주는 인물 다음에 둘을 둔다. */
export const JESTER = courtiers.length;
export const PRINCE = JESTER + 1;
export const meetable = [...courtiers.map((p) => p.name), jester.name, prince.name];
const MANNERS = indexOf.예의범절;
const SPEECH = indexOf.화술;
const SENSE = indexOf.감수성;
const SOCIAL = allReputations.indexOf('사교평가');
/** 한 해는 수확제를 뺀 11개월이다. 태어난 달을 다루지 않으므로 1월을 그 가운데에 둔다. */
const YEAR = 11;
const isJanuary = (month: number) => month % YEAR === 6;

export function compile(config: Config): Compiled {
  const { rules } = config;
  const move = (name: string): Move => {
    const a = config.actions[name];
    const effects = Object.entries(a.effects);
    return {
      name, gold: a.gold, stress: a.stress,
      at: effects.map(([k]) => indexOf[k]),
      by: effects.map(([, n]) => (n > 0 ? n * rules.growth : n)),
      job: a.jobWeight === undefined ? null : name.replace(/ 근무$/, ''),
      jobWeight: a.jobWeight ?? 0,
    };
  };
  const max = allStats.map((s) => (skills.has(s) ? rules.skillMax : rules.basicMax));
  const reputationOf = allStats.map((s) => allReputations.findIndex((r) => reputationSkills[r].includes(s)));
  return {
    config,
    moves: Object.keys(config.actions).filter((n) => n !== REST).map(move),
    rest: move(REST),
    max,
    reputationOf,
    world: createWorld({ at: indexOf, REP: REPUTATION_AT, fieldOf: reputationOf, max, basicMax: rules.basicMax, rate: rules.reputationRate, cap: rules.reputationCap, set: { ...config.world, months: MONTHS } }),
    people: courtiers.map((p) => ({ from: indexOf[p.from], ...config.castle.people[p.name] })),
  };
}

/** 행동의 효과를 받은 뒤의 값. 아이템과 이벤트를 뺀, 스스로 기른 값이다. */
export function after({ config, max, reputationOf }: Compiled, { own, talent }: Pick<Play, 'own' | 'talent'>, i: number, amount: number): number {
  const { slowdown } = config.rules;
  const skill = reputationOf[i];
  let gain = amount;
  if (amount > 0 && skill >= 0) gain *= talent[skill] * (slowdown ? Math.max(0, 1 - own[i] / max[i]) ** slowdown : 1);
  return Math.min(max[i], Math.max(0, own[i] + gain));
}

export type Play = WorldPlay & {
  /** 평가 순번 → 그 분야 기술이 자라는 배율 */
  talent: number[];
  jobScores: Record<string, number>;
  /** 행동 순번 → 성공 횟수 */
  counts: number[];
  /** 왕궁 인물 순번 → 만난 횟수, 얻은 인맥 */
  met: number[];
  /** 지금이 청년무관이 오는 1월인지 */
  january: boolean;
  blood: string;
  /** 이번 달에 이미 만난 사람. 같은 사람은 한 달에 한 번만 만난다. */
  seen: boolean[];
};

export const tiesOf = (p: Play) => Math.min(TIES_MAX, p.ties.reduce((a, b) => a + b, TIES_START));
/** 지금 만나면 오르는 인맥 */
export function tieGain(c: Compiled, p: Play, i: number): number {
  const { from, manners, per, once, total } = c.people[i];
  if (p.v[MANNERS] < manners) return 0;
  return Math.max(0, Math.min(once, total - p.ties[i], Math.floor(p.v[from] / per)));
}
export function canMeet(c: Compiled, p: Play, i: number): boolean {
  if (p.seen[i]) return false;
  if (i === PRINCE) return p.january;
  return i === JESTER ? p.v[SPEECH] >= c.config.castle.jester.speech : p.v[MANNERS] >= c.people[i].manners;
}
/** 1월에는 청년무관을, 다른 달에는 인맥이 가장 많이 오르는 사람을 만난다. 더 오를 곳이 없으면 -1 */
export function meetForTies(c: Compiled, p: Play): number {
  if (canMeet(c, p, PRINCE)) return PRINCE;
  let best = -1;
  let most = 0;
  for (let i = 0; i < JESTER; i++) {
    const n = canMeet(c, p, i) ? tieGain(c, p, i) : 0;
    if (n > most) [best, most] = [i, n];
  }
  return best;
}
/** 할 행동의 순번. 쉬려면 -1, 무사수행을 떠나려면 그 목적 */
type Choose = (p: Play) => number | Trip;
/** 왕궁에서 만날 사람의 순번. 가지 않으려면 -1 */
type Meet = (p: Play) => number;
type Watch = { trip?: (t: Trip, win: boolean) => void; move?: (m: Move, win: boolean) => void; month?: (n: number, p: Play, sick: boolean, bad: boolean) => void };

const add = ({ max }: Compiled, p: Play, i: number, amount: number) => { p.own[i] = Math.min(max[i], Math.max(0, p.own[i] + amount)); };
const apply = (c: Compiled, p: Play, m: Move) => { for (let k = 0; k < m.at.length; k++) p.own[m.at[k]] = after(c, p, m.at[k], m.by[k]); };

/** 시작 상태를 만든다. blood를 주면 그 혈액형으로 태어난다. */
export function born(c: Compiled, rand: () => number, blood?: string): Play {
  const { config, moves, max, world } = c;
  const { rules } = config;
  const p = { v: new Float64Array(quantities.length), talent: allReputations.map(() => 1 + ((rand() * 2 - 1) * rules.talentSpread) / 100), gold: rules.startGold, jobScores: {}, counts: moves.map(() => 0),
    met: Array(PRINCE + 1).fill(0), ties: courtiers.map(() => 0), january: false, seen: [], rand } as unknown as Play;
  world.init(p);
  p.tiesTotal = () => tiesOf(p);
  const roll = bloodTypes[Math.floor(rand() * bloodTypes.length)];
  p.blood = (bloodTypes.find((b) => b.name === blood) ?? roll).name;
  allStats.forEach((s, i) => {
    const spread = s === '업보' || s === '스트레스' ? 0 : config.startSpread;
    p.own[i] = Math.min(max[i], Math.max(0, config.start[s] + (rand() * 2 - 1) * spread));
  });
  world.refresh(p);
  return p;
}
/** 왕궁에서 i번째 사람을 만난다. */
export function visit(c: Compiled, p: Play, i: number) {
  const { jester } = c.config.castle;
  if (i < JESTER) p.ties[i] += tieGain(c, p, i);
  if (i === JESTER) {
    add(c, p, SENSE, jester.sense);
    // 평가가 0이면 더 깎이지 않으므로, 실제로 깎인 만큼만 남긴다.
    p.minus[SOCIAL] += Math.min(jester.social, p.v[REPUTATION_AT + SOCIAL]);
    c.world.refresh(p);
  }
  p.met[i]++;
  if (c.world.on && i === JESTER && p.met[i] === jester.harpAt) c.world.gain(p, '왕가의 하프');
}
/** 그달의 질병과 불량 */
export type Condition = { sick: boolean; bad: boolean };
export const conditionOf = ({ config: { rules } }: Compiled, { v }: Play): Condition => ({
  sick: v[STRESS] - v[HEALTH] >= rules.sickFrom,
  bad: v[STRESS] - Math.max(v[MORALITY], v[FAITH]) >= rules.badFrom,
});
/** 한 칸을 쉰다. */
export function relax(c: Compiled, p: Play) {
  const { rest, world } = c;
  // 쉬는 데 드는 돈이 모자라면 있는 만큼만 쓴다.
  p.gold = Math.max(0, p.gold + rest.gold);
  add(c, p, STRESS, rest.stress);
  apply(c, p, rest);
  world.rest(p);
  world.refresh(p);
}
/** 행동이 성공할 확률(%) */
export function successOf({ config: { rules } }: Compiled, p: Play, m: Move, { sick, bad }: Condition): number {
  let chance = 100 - Math.max(0, p.v[STRESS] - rules.stressFrom) * rules.stressPenalty;
  if (sick) chance -= rules.sickPenalty;
  // 문서 5.4: 불량은 노동 성공률을 낮춘다.
  if (bad && m.job) chance -= rules.badPenalty;
  return Math.max(rules.minSuccess, chance);
}
/** 한 칸 동안 행동을 한다. 성공하면 true */
export function work(c: Compiled, p: Play, pick: number, condition: Condition): boolean {
  const m = c.moves[pick];
  const win = p.rand() * 100 < successOf(c, p, m, condition);
  // 교육비는 실패해도 들고, 급여는 성공해야 받는다.
  if (win || m.gold < 0) p.gold += costOf(c, p, m);
  if (win) {
    p.counts[pick]++;
    if (m.job) p.jobScores[m.job] = (p.jobScores[m.job] ?? 0) + m.jobWeight;
    apply(c, p, m);
  }
  add(c, p, STRESS, m.stress);
  c.world.refresh(p);
  return win;
}
/** 혈액형의 한 달 효과 */
export function monthly(c: Compiled, p: Play) {
  for (const [k, n] of Object.entries(bloodTypes.find((b) => b.name === p.blood)!.monthly)) add(c, p, indexOf[k], n);
  c.world.refresh(p);
}
/** 달이 바뀔 때 질병이 깊으면 숨질 수 있다. */
export const dies = ({ config: { rules } }: Compiled, p: Play) =>
  p.rand() * 100 < rules.deathChance && p.v[STRESS] - p.v[HEALTH] >= rules.deathFrom;
/** 어떤 행동에 성공한 횟수 */
export const countOf = (c: Compiled, p: Play, name: string) => p.counts[c.moves.findIndex((m) => m.name === name)] ?? 0;
export const drillsOf = (c: Compiled, p: Play) => countOf(c, p, '검술 교육') + countOf(c, p, '격투술 교육');
export const finish = (c: Compiled, p: Play) => judge(
  {
    v: Object.fromEntries(quantities.map((q, i) => [q, p.v[i]])), jobScores: p.jobScores,
    paintingCount: countOf(c, p, '미술 교육'), danceCount: countOf(c, p, '무용 교육'),
    harp: p.met[JESTER] >= c.config.castle.jester.harpAt,
  },
  c.config.rules,
);

/** 88개월을 한 번 진행하고 엔딩 id를 돌려준다. prepare는 시작 상태를 보고 행동을 고르는 방법을 정한다. */
export function play(c: Compiled, rand: () => number, prepare: (p: Play) => { choose: Choose; meet: Meet; value: Value }, watch: Watch = {}): { ending: string; p: Play } {
  const { config, moves, rest, world } = c;
  const { rules, players } = config;
  const p = born(c, rand);
  const { choose, meet, value } = prepare(p);
  const restAt = players.restAt + (rand() * 2 - 1) * players.restSpread;
  watch.month?.(0, p, false, false);

  for (let month = 1; month <= MONTHS; month++) {
    world.begin(p, month, value, drillsOf(c, p));
    const condition = conditionOf(c, p);
    p.january = isJanuary(month);
    p.seen.length = 0;
    for (let n = 0; n < config.castle.visits; n++) {
      const i = meet(p);
      if (i < 0 || !canMeet(c, p, i)) break;
      visit(c, p, i);
      p.seen[i] = true;
    }
    for (let slot = 0; slot < rules.actionsPerMonth; slot++) {
      const pick = p.v[STRESS] >= restAt ? -1 : choose(p);
      if (typeof pick !== 'number') {
        const win = world.travel(p, pick);
        watch.trip?.(pick, win);
      } else if (pick < 0) {
        relax(c, p);
        watch.move?.(rest, true);
      } else {
        const win = work(c, p, pick, condition);
        watch.move?.(moves[pick], win);
      }
    }
    monthly(c, p);
    world.end(p, value, countOf(c, p, '미술 교육'));
    if (dies(c, p)) return { ending: 'X01', p };
    watch.month?.(month, p, condition.sick, condition.bad);
  }
  return { ending: finish(c, p), p };
}

export const seeded = (seed: number, run: number) => random(seed * 1_000_003 + run * 7919);

/** 교육비에는 인맥 할인을 적용한다. */
export const costOf = (c: Compiled, p: Play, m: Move) => (m.gold < 0 ? m.gold * c.world.discount(p) : m.gold);

/** 살 수 있는 행동 가운데 가중치대로 하나를 뽑는다. 없으면 -1 */
export function pickWeighted(c: Compiled, p: Play, weight: (i: number) => number): number {
  const weights = c.moves.map((m, i) => (p.gold + Math.min(0, costOf(c, p, m)) < 0 ? 0 : weight(i)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = p.rand() * total;
  if (total === 0) return -1;
  const pick = weights.findIndex((w) => (roll -= w) < 0);
  return pick < 0 ? weights.findLastIndex((w) => w > 0) : pick;
}

/** 가장 낮은 평가의 순번 */
function lowest(p: Play): number {
  let low = 0;
  for (let r = 1; r < allReputations.length; r++) if (p.v[REPUTATION_AT + r] < p.v[REPUTATION_AT + low]) low = r;
  return low;
}
const ART = indexOf.예술;
const KARMA = indexOf.업보;
const fieldOf = allStats.map((s) => allReputations.findIndex((r) => reputationSkills[r].includes(s)));
/** 유형별 플레이어가 i번째 값이 n만큼 달라지는 것을 얼마나 반기는지 */
function wantOf(p: Play, type: string, low: number, targets: Set<number>, i: number, n: number): number {
  if (i === STRESS) return -n / 40;
  if (i >= REPUTATION_AT) {
    const field = i - REPUTATION_AT;
    if (type === 'balance') return field === low ? n / 5 : 0;
    for (const t of targets) if (fieldOf[t] === field && t !== ART) return n / 5;
    return 0;
  }
  if (type === 'karma') return i === KARMA ? n / 5 : i === MORALITY ? -n / 10 : n / 60;
  if (i === KARMA) return -n / 10;
  // 도덕성이 30 밑으로 내려가지 않게 조심한다.
  if (i === MORALITY) return n < 0 && p.v[i] + n < 40 ? -5 : n / 30;
  if (targets.has(i)) return n / 4;
  // 예술이 가장 높은 기술이 되면 예술 계열로 빠진다.
  if (i === ART && n > 0 && type !== 'art' && type !== 'random') {
    let top = 0;
    for (let k = 0; k < fieldOf.length; k++) if (fieldOf[k] >= 0 && k !== ART) top = Math.max(top, p.v[k]);
    if (p.v[i] + n > top) return -5;
  }
  return n / 60;
}

export function simulate(config: Config, runs: number, seed: number): Result {
  const { players } = config;
  const compiled = compile(config);
  const { moves } = compiled;
  const jobs = moves.flatMap((m, i) => (m.job ? [i] : []));
  const raises = (targets: string[]) => moves.map((m) => m.at.some((i, k) => m.by[k] > 0 && targets.includes(allStats[i])));
  const goals: Record<string, boolean[]> = Object.fromEntries(
    playerTypes.filter((t) => t.target).map((t) => [t.key, raises(t.target!)]),
  );
  const targets: Record<string, Set<number>> = Object.fromEntries(
    playerTypes.map((t) => [t.key, new Set((t.target ?? []).map((s) => indexOf[s]))]),
  );
  const reputationGoals = allReputations.map((r) => raises(reputationSkills[r]));

  const result: Result = {
    runs, endings: {}, byType: {}, typeRuns: {}, sickRate: 0, badRate: 0,
    castle: {
      people: Object.fromEntries(meetable.map((n) => [n, { visits: 0, ties: 0, met: 0, full: 0 }])), harp: 0, bond: 0,
    },
    world: { trips: 0, kinds: {}, contests: Object.fromEntries(CONTESTS.map((n) => [n, 0])), items: {} },
    actions: Object.fromEntries(Object.keys(config.actions).map((n) => [n, { tries: 0, wins: 0 }])),
    monthly: Array.from({ length: MONTHS + 1 }, () => ({
      reputations: Object.fromEntries(allReputations.map((r) => [r, 0])), ties: 0, stress: 0, health: 0, alive: 0,
    })),
  };
  const shareTotal = playerTypes.reduce((sum, t) => sum + players.shares[t.key], 0);
  let months = 0;

  for (let run = 0; run < runs; run++) {
    // 비중대로 고르게 나눠 유형별 인원이 운에 흔들리지 않게 한다.
    let at = ((run + 0.5) / runs) * (shareTotal || playerTypes.length);
    const type = playerTypes.find((t) => (at -= shareTotal ? players.shares[t.key] : 1) < 0) ?? playerTypes[0];

    const { ending, p: end } = play(compiled, seeded(seed, run), (p) => {
      // 정규분포에 가까운 개인 취향(균등분포 셋의 합)
      const taste = moves.map(() => Math.exp((p.rand() + p.rand() + p.rand() - 1.5) * 2 * players.variety));
      const ownJob = jobs[Math.floor(p.rand() * jobs.length)];
      const value: Value = (list) => {
        const low = type.key === 'balance' ? lowest(p) : -1;
        let sum = 0;
        for (const [i, n] of list) sum += wantOf(p, type.key, low, targets[type.key], i, n);
        return sum;
      };
      const choose = () => {
        if (compiled.world.on && p.rand() * 100 < config.world.trip) {
          const aimless = type.key === 'random' || type.key === 'job';
          const [trip, worth] = aimless ? [compiled.world.anyTrip(p, value), 1] : compiled.world.bestTrip(p, value);
          if (trip && worth > 0) return trip;
        }
        const low = lowest(p);
        const goal = type.key === 'balance' ? reputationGoals[low] : goals[type.key];
        return pickWeighted(compiled, p, (i) => taste[i] * ((type.key === 'job' ? i === ownJob : goal?.[i]) ? players.focus : 1));
      };
      const meet = () => {
        if (type.key === 'random') {
          const open = p.met.flatMap((_, i) => (canMeet(compiled, p, i) ? [i] : []));
          return open.length ? open[Math.floor(p.rand() * open.length)] : -1;
        }
        // 예술 성향은 하프를 얻을 때까지 어릿광대를 먼저 만난다.
        if (type.key === 'art' && p.met[JESTER] < config.castle.jester.harpAt && canMeet(compiled, p, JESTER)) return JESTER;
        return meetForTies(compiled, p);
      };
      return { choose, meet, value };
    }, {
      trip: (trip, win) => {
        const k = (result.world.kinds[trip.kind] ??= { tries: 0, wins: 0 });
        k.tries++;
        if (win) k.wins++;
      },
      move: (m, win) => {
        const a = result.actions[m.name];
        a.tries++;
        if (win) a.wins++;
      },
      month: (n, p, sick, bad) => {
        const m = result.monthly[n];
        allReputations.forEach((r, i) => { m.reputations[r] += p.v[REPUTATION_AT + i]; });
        m.ties += tiesOf(p);
        m.stress += p.v[STRESS];
        m.health += p.v[HEALTH];
        m.alive++;
        if (n) months++;
        if (sick) result.sickRate++;
        if (bad) result.badRate++;
      },
    });
    meetable.forEach((name, i) => {
      const person = result.castle.people[name];
      person.visits += end.met[i];
      if (end.met[i]) person.met++;
      if (i >= JESTER) return;
      person.ties += end.ties[i];
      if (end.ties[i] >= compiled.people[i].total) person.full++;
    });
    if (end.met[JESTER] >= config.castle.jester.harpAt) result.castle.harp++;
    if (end.met[PRINCE] * config.castle.prince.bond >= PRINCESS_BOND) result.castle.bond++;
    result.world.trips += end.trips;
    CONTESTS.forEach((name, i) => { result.world.contests[name] += end.wins[i]; });
    for (const name in end.items) result.world.items[name] = (result.world.items[name] ?? 0) + 1;
    const group = groupOfEnding[ending];
    result.endings[ending] = (result.endings[ending] ?? 0) + 1;
    result.typeRuns[type.key] = (result.typeRuns[type.key] ?? 0) + 1;
    const own = (result.byType[type.key] ??= {});
    own[group] = (own[group] ?? 0) + 1;
  }

  for (const m of result.monthly) {
    if (!m.alive) continue;
    for (const r of allReputations) m.reputations[r] /= m.alive;
    m.ties /= m.alive;
    m.stress /= m.alive;
    m.health /= m.alive;
  }
  result.sickRate /= months || 1;
  result.badRate /= months || 1;
  return result;
}

/** 고르게 나온다면 몇 가지 엔딩에 해당하는지(엔트로피의 지수). 쏠릴수록 1에 가깝다. */
export function effectiveCount(result: Result): number {
  let entropy = 0;
  for (const n of Object.values(result.endings)) entropy -= (n / result.runs) * Math.log(n / result.runs);
  return Math.exp(entropy);
}
