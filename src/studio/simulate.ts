import { courtiers, jester, prince, PRINCESS_BOND, TIES_MAX, TIES_START } from '../castle';
import { endingGroups } from '../endings';
import { reputationSkills } from '../stats';
import { allReputations, allStats, bloodTypes, MONTHS, playerTypes, REST, type Config } from './config';
import { judge } from './judge';
import { CONTESTS, createWorld, type Trip, type Value, type World, type WorldPlay } from '../../wiki/시뮬레이션/실행/world.mjs';
import { DAYS, FULL_BONUS, gainRates, payRates, studyStep, wageStep, zodiacOf } from '../../wiki/시뮬레이션/실행/life.mjs';

export type Result = {
  runs: number;
  /** 엔딩 id → 횟수 */
  endings: Record<string, number>;
  /** 플레이어 유형 → 엔딩 그룹 key → 횟수 */
  byType: Record<string, Record<string, number>>;
  typeRuns: Record<string, number>;
  /** 행동 → 고른 횟수, 성공한 날을 칸으로 센 수 */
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
  name: string; index: number; gold: number; stress: number;
  /** 단계 → 일당이나 수업료의 배율, 단계 → 배우는 양의 배율(효과마다) */
  pays: number[]; gains: (number[] | undefined)[];
  /** 배열 위치와 변화량(증가 배율까지 반영) */
  at: number[]; by: number[];
  /** 근무라면 이력에 남는 이름과 가중치 */
  job: string | null; jobWeight: number;
  /** 할 수 있는 나이, 최소 능력치의 배열 위치와 값 */
  age: number; needs: number[]; least: number[];
};
export type Compiled = {
  config: Config;
  moves: Move[];
  rest: Move;
  /** 비뚤어졌을 때 마음을 다잡으러 가는 교회 근무의 순번 */
  church: number;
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
/** 한 해는 수확제를 뺀 11개월이다. */
const YEAR = 11;

export function compile(config: Config): Compiled {
  const { rules } = config;
  const move = (name: string, index: number): Move => {
    const a = config.actions[name];
    const effects = Object.entries(a.effects);
    return {
      name, index, gold: a.gold, stress: a.stress,
      pays: payRates(name) ?? [1], gains: effects.map(([k]) => gainRates(name, k)),
      at: effects.map(([k]) => indexOf[k]),
      by: effects.map(([, n]) => (n > 0 ? n * rules.growth : n)),
      job: a.jobWeight === undefined ? null : name.replace(/ 근무$/, ''),
      jobWeight: a.jobWeight ?? 0,
      age: a.age ?? 0,
      needs: Object.keys(a.need ?? {}).map((k) => indexOf[k]),
      least: Object.values(a.need ?? {}),
    };
  };
  const max = allStats.map((s) => (skills.has(s) ? rules.skillMax : rules.basicMax));
  const reputationOf = allStats.map((s) => allReputations.findIndex((r) => reputationSkills[r].includes(s)));
  return {
    config,
    moves: Object.keys(config.actions).filter((n) => n !== REST).map(move),
    rest: move(REST, -1),
    church: Object.keys(config.actions).indexOf('교회 근무'),
    max,
    reputationOf,
    world: createWorld({ at: indexOf, REP: REPUTATION_AT, fieldOf: reputationOf, max, basicMax: rules.basicMax, rate: rules.reputationRate, cap: rules.reputationCap, set: { ...config.world, ...config.life, sickFrom: rules.sickFrom, badFrom: rules.badFrom, months: MONTHS } }),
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

/** 교육의 단계나 일당의 단계 */
export const levelOf = (p: Pick<Play, 'counts' | 'days'>, m: Move) => (m.job ? wageStep(p.days[m.name] ?? 0) : m.gold < 0 ? studyStep(p.counts[m.index]) : 0);
/** 한 칸을 모두 성공했을 때 k번째 효과의 양 */
export const gainOf = (p: Play, m: Move, k: number) => m.by[k] * (m.gains[k]?.[levelOf(p, m)] ?? 1);

export type Play = WorldPlay & {
  /** 평가 순번 → 그 분야 기술이 자라는 배율 */
  talent: number[];
  jobScores: Record<string, number>;
  /** 행동 순번 → 성공 횟수 */
  counts: number[];
  /** 근무 → 성공한 날 수. 일당의 단계를 정한다. */
  days: Record<string, number>;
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
type Watch = { trip?: (t: Trip, win: boolean) => void; /** share는 성공한 날의 비율 */ move?: (m: Move, share: number) => void; month?: (n: number, p: Play, sick: boolean, bad: boolean) => void };

const add = ({ max }: Compiled, p: Play, i: number, amount: number) => { p.own[i] = Math.min(max[i], Math.max(0, p.own[i] + amount)); };
const apply = (c: Compiled, p: Play, m: Move, gains: number[], share: number) => { for (let k = 0; k < m.at.length; k++) p.own[m.at[k]] = after(c, p, m.at[k], gains[k] * share); };

export type Birth = { month: number; day: number; blood: string };
/** 시작 상태를 만든다. birth를 주면 그날 그 혈액형으로 태어난다. */
export function born(c: Compiled, rand: () => number, birth?: Birth): Play {
  const { config, moves, world } = c;
  const { rules } = config;
  const p = { v: new Float64Array(quantities.length), talent: allReputations.map(() => 1 + ((rand() * 2 - 1) * rules.talentSpread) / 100), gold: rules.startGold, jobScores: {}, counts: moves.map(() => 0),
    met: Array(PRINCE + 1).fill(0), ties: courtiers.map(() => 0), january: false, seen: [], rand } as unknown as Play;
  world.init(p);
  p.tiesTotal = () => tiesOf(p);
  const roll = bloodTypes[Math.floor(rand() * bloodTypes.length)];
  p.blood = (bloodTypes.find((b) => b.name === birth?.blood) ?? roll).name;
  const [month, day] = [1 + Math.floor(rand() * 12), 1 + Math.floor(rand() * 28)];
  world.born(p, zodiacOf(birth?.month ?? month, birth?.day ?? day).name, birth?.month ?? month, (s) =>
    config.startBonus[s] + (s === '업보' || s === '스트레스' ? 0 : (rand() * 2 - 1) * config.startSpread));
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
/** 휴식의 스트레스 배율. 자유행동 한 칸의 원작 값은 50이다. */
export const reliefOf = (c: Compiled) => c.rest.stress / -50;
/** 한 칸을 쉰다. kind는 휴식의 종류 */
export const relax = (c: Compiled, p: Play, kind: string) => c.world.rest(p, kind, reliefOf(c));
/** 나이와 최소 능력치로 정해지는 근무의 성공률(0~1). 능력치가 스트레스보다 넉넉히 높아야 1이다. */
export function fitOf({ config: { rules }, world }: Compiled, p: Play, m: Move): number {
  if (p.age < m.age || (m.job && world.life.barred(p, m.name))) return 0;
  let fit = 1;
  const margin = p.v[STRESS] * rules.needStress;
  for (let k = 0; k < m.needs.length; k++) {
    const spare = p.v[m.needs[k]] - m.least[k];
    if (spare < 0) return 0;
    if (spare < margin) fit *= spare / margin;
  }
  return fit;
}
/** 하루의 행동이 성공할 확률(%) */
export function successOf(c: Compiled, p: Play, m: Move, { sick, bad }: Condition): number {
  const { rules, life } = c.config;
  const stress = p.v[STRESS];
  let chance = 100 - Math.max(0, stress - rules.stressFrom) * rules.stressPenalty;
  if (sick) chance -= rules.sickPenalty;
  chance = Math.max(rules.minSuccess, chance);
  // 위키의 교육 단계: 체력 ÷ 2 × (1 + 난수) ≥ 스트레스 × 난수
  if (m.gold < 0 && stress > p.v[HEALTH]) chance = Math.min(chance, (100 * p.v[HEALTH]) / (2 * stress - p.v[HEALTH]));
  // 위키의 근무 성공 판정: 불량이면 정해진 비율이 실패한다.
  if (bad && m.job) chance *= 1 - (c.world.life.malice(p) >= life.heavyFrom ? life.badHeavy : rules.badPenalty) / 100;
  return Math.min(chance, 100 * fitOf(c, p, m));
}
/** 한 칸(10일) 동안 행동을 한다. 성공한 날 수를 돌려준다. */
export function work(c: Compiled, p: Play, pick: number, condition: Condition): number {
  const m = c.moves[pick];
  const chance = successOf(c, p, m, condition);
  let days = 0;
  for (let d = 0; d < DAYS; d++) if (p.rand() * 100 < chance) days++;
  const share = days / DAYS;
  // 수업료는 실패해도 들고, 일당은 성공한 날만 받는다. 하루도 실패하지 않으면 절반을 더 받는다.
  const pay = costOf(c, p, m);
  p.gold += pay < 0 ? pay : pay * share * (days === DAYS ? FULL_BONUS : 1);
  // 근무는 실패한 날에도 능력치가 똑같이 달라진다.
  apply(c, p, m, m.by.map((_, k) => gainOf(p, m, k)), m.gold < 0 ? share : 1);
  if (days) {
    p.counts[pick]++;
    if (m.job) {
      p.jobScores[m.job] = (p.jobScores[m.job] ?? 0) + m.jobWeight;
      p.days[m.name] = (p.days[m.name] ?? 0) + days;
    }
  }
  add(c, p, STRESS, m.stress);
  c.world.life.home(p, m.name);
  c.world.refresh(p);
  return days;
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
/** 스승이 찾아올 때 보는 성공 횟수 */
export const doneOf = (c: Compiled, p: Play) => ({
  fight: countOf(c, p, '검술 교육') + countOf(c, p, '격투술 교육'),
  magic: countOf(c, p, '마법 교육'),
  house: countOf(c, p, '집안일') + countOf(c, p, '식당 근무') + countOf(c, p, '주점 근무'),
});
export const finish = (c: Compiled, p: Play) => judge(
  {
    v: Object.fromEntries(quantities.map((q, i) => [q, p.v[i]])), jobScores: p.jobScores,
    paintingCount: countOf(c, p, '미술 교육'), danceCount: countOf(c, p, '무용 교육'),
    harp: p.met[JESTER] >= c.config.castle.jester.harpAt,
  },
  c.config.rules,
);

/** 88개월을 한 번 진행하고 엔딩 id를 돌려준다. prepare는 시작 상태를 보고 행동을 고르는 방법을 정한다. */
export function play(c: Compiled, rand: () => number, prepare: (p: Play) => { choose: Choose; meet: Meet; value: Value; care: number }, watch: Watch = {}): { ending: string; p: Play } {
  const { config, moves, rest, world } = c;
  const { rules, players } = config;
  const p = born(c, rand);
  const { choose, meet, value, care } = prepare(p);
  const restAt = players.restAt + (rand() * 2 - 1) * players.restSpread;
  watch.month?.(0, p, false, false);

  for (let month = 1; month <= MONTHS; month++) {
    world.begin(p, month, value, doneOf(c, p), care);
    const condition = conditionOf(c, p);
    p.january = month % YEAR === p.cal.newYear;
    p.seen.length = 0;
    for (let n = 0; n < config.castle.visits && !p.away; n++) {
      const i = meet(p);
      if (i < 0 || !canMeet(c, p, i)) break;
      visit(c, p, i);
      p.seen[i] = true;
    }
    for (let slot = 0; slot < rules.actionsPerMonth && !p.away; slot++) {
      let pick = p.v[STRESS] >= restAt ? -1 : choose(p);
      // 불량일 때는 쉬어도 풀리지 않아, 대신 교회에서 마음을 다잡는다.
      if (pick === -1 && condition.bad && !condition.sick && fitOf(c, p, moves[c.church]) > 0) pick = c.church;
      if (typeof pick !== 'number') {
        const win = world.travel(p, pick);
        watch.trip?.(pick, win);
      } else if (pick < 0) {
        relax(c, p, world.bestRest(p, value, condition, reliefOf(c)));
        watch.move?.(rest, 1);
      } else {
        const days = work(c, p, pick, condition);
        watch.move?.(moves[pick], days / DAYS);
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

/** 한 칸에 드는 수업료(−)나 모두 성공했을 때의 일당(+). 수업료에는 배율과 인맥 할인을 적용한다. */
export function costOf(c: Compiled, p: Play, m: Move): number {
  const full = m.gold * DAYS * (m.pays[levelOf(p, m)] ?? 1);
  return m.gold < 0 ? full * c.config.life.tuition * c.world.discount(p) : full;
}

/** 할 수 있는 행동 가운데 가중치대로 하나를 뽑는다. 조건이 모자라 실패하기 쉬운 근무는 그만큼 덜 고른다. 없으면 -1 */
export function pickWeighted(c: Compiled, p: Play, weight: (i: number) => number): number {
  const weights = c.moves.map((m, i) => (p.gold + Math.min(0, costOf(c, p, m)) < 0 ? 0 : weight(i) * fitOf(c, p, m)));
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
function wantOf(world: World, p: Play, type: string, low: number, targets: Set<number>, i: number, n: number): number {
  if (i === STRESS) return -n / 40;
  if (i >= REPUTATION_AT) {
    const field = i - REPUTATION_AT;
    if (type === 'balance') return field === low ? n / 5 : 0;
    for (const t of targets) if (fieldOf[t] === field && t !== ART) return n / 5;
    return 0;
  }
  if (type === 'karma') return i === KARMA ? n / 5 : i === MORALITY ? -n / 10 : n / 60;
  if (i === KARMA) return -n / 10;
  // 감수성이 가장 높아져 가출하지 않게 조심한다.
  if (i === SENSE && n > 0 && type !== 'random' && world.life.restless(p, n)) return -10;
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
  /** 감수성을 올리는 행동 */
  const moody = raises(['감수성']);
  const targets: Record<string, Set<number>> = Object.fromEntries(
    playerTypes.map((t) => [t.key, new Set((t.target ?? []).map((s) => indexOf[s]))]),
  );
  const reputationGoals = allReputations.map((r) => raises(reputationSkills[r]));
  /** 근무 하나만 하는 플레이어의 목표. 아직 조건이 모자라면 그 조건을 올리는 행동을 한다. */
  const only = moves.map((_, i) => moves.map((_, k) => k === i));
  const prepare = moves.map((m) => raises(m.needs.map((q) => allStats[q])));
  const jobGoal = (p: Play, job: number) => (fitOf(compiled, p, moves[job]) < 0.5 ? prepare[job] : only[job]);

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
        for (const [i, n] of list) sum += wantOf(compiled.world, p, type.key, low, targets[type.key], i, n);
        return sum;
      };
      const choose = () => {
        if (compiled.world.on && p.rand() * 100 < config.world.trip) {
          const aimless = type.key === 'random' || type.key === 'job';
          const [trip, worth] = aimless ? [compiled.world.anyTrip(p, value), 1] : compiled.world.bestTrip(p, value);
          if (trip && worth > 0) return trip;
        }
        const low = lowest(p);
        const goal = type.key === 'balance' ? reputationGoals[low] : type.key === 'job' ? jobGoal(p, ownJob) : goals[type.key];
        const calm = type.key === 'random' || !compiled.world.life.restless(p, 15);
        return pickWeighted(compiled, p, (i) => taste[i] * (goal?.[i] ? players.focus : 1) * (calm || !moody[i] ? 1 : 0.1));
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
      return { choose, meet, value, care: config.life.care };
    }, {
      trip: (trip, win) => {
        const k = (result.world.kinds[trip.kind] ??= { tries: 0, wins: 0 });
        k.tries++;
        if (win) k.wins++;
      },
      move: (m, share) => {
        const a = result.actions[m.name];
        a.tries++;
        a.wins += share;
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
