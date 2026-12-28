import { courtiers, jester, prince, PRINCESS_BOND, TIES_MAX, TIES_START } from '../castle';
import { endingGroups } from '../endings';
import { reputationSkills } from '../stats';
import { allReputations, allStats, bloodTypes, MONTHS, playerTypes, REST, type Config } from './config';
import { judge } from './judge';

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
};

export const groupOfEnding: Record<string, string> = Object.fromEntries(
  endingGroups.flatMap((g) => g.endings.map((e) => [e.id, g.key])),
);

/** mulberry32. 플레이마다 시드를 고정해 수치만 바꾼 결과를 서로 비교할 수 있게 한다. */
function random(seed: number) {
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
  return {
    config,
    moves: Object.keys(config.actions).filter((n) => n !== REST).map(move),
    rest: move(REST),
    max: allStats.map((s) => (skills.has(s) ? rules.skillMax : rules.basicMax)),
    reputationOf: allStats.map((s) => allReputations.findIndex((r) => reputationSkills[r].includes(s))),
    people: courtiers.map((p) => ({ from: indexOf[p.from], ...config.castle.people[p.name] })),
  };
}

/** 행동의 효과를 받은 뒤의 값 */
export function after({ config, max, reputationOf }: Compiled, { v, talent }: Pick<Play, 'v' | 'talent'>, i: number, amount: number): number {
  const { slowdown } = config.rules;
  const skill = reputationOf[i];
  let gain = amount;
  if (amount > 0 && skill >= 0) gain *= talent[skill] * (slowdown ? Math.max(0, 1 - v[i] / max[i]) ** slowdown : 1);
  return Math.min(max[i], Math.max(0, v[i] + gain));
}

export type Play = {
  v: Float64Array;
  /** 평가 순번 → 그 분야 기술이 자라는 배율 */
  talent: number[];
  gold: number;
  jobScores: Record<string, number>;
  /** 행동 순번 → 성공 횟수 */
  counts: number[];
  /** 왕궁 인물 순번 → 만난 횟수, 얻은 인맥 */
  met: number[];
  ties: number[];
  /** 평가 순번 → 기술과 관계없이 더하거나 뺀 값 */
  bonus: number[];
  /** 지금이 청년무관이 오는 1월인지 */
  january: boolean;
  /** 이번 달에 이미 만난 사람. 같은 사람은 한 달에 한 번만 만난다. */
  seen: boolean[];
  rand: () => number;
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
/** 할 행동의 순번. 쉬려면 -1 */
type Choose = (p: Play) => number;
/** 왕궁에서 만날 사람의 순번. 가지 않으려면 -1 */
type Meet = (p: Play) => number;
type Watch = { move?: (m: Move, win: boolean) => void; month?: (n: number, p: Play, sick: boolean, bad: boolean) => void };

/** 88개월을 한 번 진행하고 엔딩 id를 돌려준다. prepare는 시작 상태를 보고 행동을 고르는 방법을 정한다. */
export function play(c: Compiled, rand: () => number, prepare: (p: Play) => { choose: Choose; meet: Meet }, watch: Watch = {}): { ending: string; p: Play } {
  const { config, moves, rest, max } = c;
  const { rules, players } = config;
  const v = new Float64Array(quantities.length);
  const p: Play = { v, talent: allReputations.map(() => 1 + ((rand() * 2 - 1) * rules.talentSpread) / 100), gold: rules.startGold, jobScores: {}, counts: moves.map(() => 0),
    met: Array(PRINCE + 1).fill(0), ties: courtiers.map(() => 0), bonus: allReputations.map(() => 0), january: false, seen: [], rand };
  const blood = Object.entries(bloodTypes[Math.floor(rand() * bloodTypes.length)].monthly).map(([k, n]) => [indexOf[k], n]);
  allStats.forEach((s, i) => {
    const spread = s === '업보' || s === '스트레스' ? 0 : config.startSpread;
    v[i] = Math.min(max[i], Math.max(0, config.start[s] + (rand() * 2 - 1) * spread));
  });
  const rate = () => {
    v.fill(0, REPUTATION_AT);
    for (let i = 0; i < REPUTATION_AT; i++) if (c.reputationOf[i] >= 0) v[REPUTATION_AT + c.reputationOf[i]] += v[i] * rules.reputationRate;
    for (let i = REPUTATION_AT; i < v.length; i++) v[i] = Math.max(0, Math.min(v[i], rules.reputationCap) + p.bonus[i - REPUTATION_AT]);
  };
  const add = (i: number, amount: number) => { v[i] = Math.min(max[i], Math.max(0, v[i] + amount)); };
  const apply = (m: Move) => { for (let k = 0; k < m.at.length; k++) v[m.at[k]] = after(c, p, m.at[k], m.by[k]); };

  const visit = (i: number) => {
    if (i < JESTER) p.ties[i] += tieGain(c, p, i);
    if (i === JESTER) {
      const { sense, social } = config.castle.jester;
      add(SENSE, sense);
      // 평가가 0이면 더 깎이지 않으므로, 실제로 깎인 만큼만 남긴다.
      p.bonus[SOCIAL] -= Math.min(social, v[REPUTATION_AT + SOCIAL]);
      rate();
    }
    p.met[i]++;
  };

  rate();
  const { choose, meet } = prepare(p);
  const restAt = players.restAt + (rand() * 2 - 1) * players.restSpread;
  watch.month?.(0, p, false, false);

  for (let month = 1; month <= MONTHS; month++) {
    const sick = v[STRESS] - v[HEALTH] >= rules.sickFrom;
    const bad = v[STRESS] - Math.max(v[MORALITY], v[FAITH]) >= rules.badFrom;
    p.january = isJanuary(month);
    p.seen.length = 0;
    for (let n = 0; n < config.castle.visits; n++) {
      const i = meet(p);
      if (i < 0 || !canMeet(c, p, i)) break;
      visit(i);
      p.seen[i] = true;
    }
    for (let slot = 0; slot < rules.actionsPerMonth; slot++) {
      const pick = v[STRESS] >= restAt ? -1 : choose(p);
      if (pick < 0) {
        // 쉬는 데 드는 돈이 모자라면 있는 만큼만 쓴다.
        p.gold = Math.max(0, p.gold + rest.gold);
        add(STRESS, rest.stress);
        apply(rest);
        rate();
        watch.move?.(rest, true);
        continue;
      }
      const m = moves[pick];
      let chance = 100 - Math.max(0, v[STRESS] - rules.stressFrom) * rules.stressPenalty;
      if (sick) chance -= rules.sickPenalty;
      // 문서 5.4: 불량은 노동 성공률을 낮춘다.
      if (bad && m.job) chance -= rules.badPenalty;
      const win = rand() * 100 < Math.max(rules.minSuccess, chance);
      // 교육비는 실패해도 들고, 급여는 성공해야 받는다.
      if (win || m.gold < 0) p.gold += m.gold;
      if (win) {
        p.counts[pick]++;
        if (m.job) p.jobScores[m.job] = (p.jobScores[m.job] ?? 0) + m.jobWeight;
        apply(m);
        rate();
      }
      add(STRESS, m.stress);
      watch.move?.(m, win);
    }
    for (const [i, n] of blood) add(i, n);
    // 달이 바뀔 때 질병이 깊으면 숨질 수 있다.
    if (rand() * 100 < rules.deathChance && v[STRESS] - v[HEALTH] >= rules.deathFrom) return { ending: 'X01', p };
    watch.month?.(month, p, sick, bad);
  }
  const count = (name: string) => p.counts[moves.findIndex((m) => m.name === name)] ?? 0;
  const ending = judge(
    {
      v: Object.fromEntries(quantities.map((q, i) => [q, v[i]])), jobScores: p.jobScores,
      paintingCount: count('미술 교육'), danceCount: count('무용 교육'),
      harp: p.met[JESTER] >= config.castle.jester.harpAt,
    },
    rules,
  );
  return { ending, p };
}

export const seeded = (seed: number, run: number) => random(seed * 1_000_003 + run * 7919);

/** 살 수 있는 행동 가운데 가중치대로 하나를 뽑는다. 없으면 -1 */
export function pickWeighted(p: Play, moves: Move[], weight: (i: number) => number): number {
  const weights = moves.map((m, i) => (p.gold + Math.min(0, m.gold) < 0 ? 0 : weight(i)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = p.rand() * total;
  if (total === 0) return -1;
  const pick = weights.findIndex((w) => (roll -= w) < 0);
  return pick < 0 ? weights.findLastIndex((w) => w > 0) : pick;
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
  const reputationGoals = allReputations.map((r) => raises(reputationSkills[r]));

  const result: Result = {
    runs, endings: {}, byType: {}, typeRuns: {}, sickRate: 0, badRate: 0,
    castle: {
      people: Object.fromEntries(meetable.map((n) => [n, { visits: 0, ties: 0, met: 0, full: 0 }])), harp: 0, bond: 0,
    },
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
      const choose = () => {
        let low = 0;
        for (let r = 1; r < allReputations.length; r++) if (p.v[REPUTATION_AT + r] < p.v[REPUTATION_AT + low]) low = r;
        const goal = type.key === 'balance' ? reputationGoals[low] : goals[type.key];
        return pickWeighted(p, moves, (i) => taste[i] * ((type.key === 'job' ? i === ownJob : goal?.[i]) ? players.focus : 1));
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
      return { choose, meet };
    }, {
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
