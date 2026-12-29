// 게임과 계산 규칙을 잇는다. 수치는 밸런싱 스튜디오의 추천안, 규칙은 시뮬레이션과 같은 함수를 쓴다.
// 상태는 저장할 수 있는 값(Sim)으로 두고, 계산할 때만 Play로 되살린다.

import type { Clash } from '../../wiki/시뮬레이션/실행/battle.mjs';
import { DIETS, ZODIACS } from '../../wiki/시뮬레이션/실행/life.mjs';
import { TIES_MAX, TIES_START } from '../castle';
import { reputationSkills } from '../stats';
import { bloodTypes, sanitize } from '../studio/config';
import recommended from '../studio/recommended.json';
import { born, compile, JESTER, PRINCE, quantities, random, REPUTATION_AT, type Birth, type Play } from '../studio/simulate';

export const config = sanitize(recommended);
export const rules = compile(config);
export const { world } = rules;
export const { life } = world;

export type Sim = Pick<Play, 'items' | 'worn' | 'gold' | 'ties' | 'met' | 'counts' | 'jobScores' | 'talent' | 'blood' | 'summer' | 'winter' | 'works' | 'work' | 'wins' | 'trips' | 'month' | 'age' | 'masters' | 'masterAt' | 'guardian'
  | 'zodiac' | 'charm' | 'cal' | 'days' | 'height' | 'weight' | 'father' | 'cube' | 'diet' | 'allowance' | 'watched' | 'away'>
  & { own: number[]; extra: number[]; direct: number[]; minus: number[]; seed: number };
const arrays = ['own', 'extra', 'direct', 'minus'] as const;

/** mulberry32의 상태는 부를 때마다 이만큼 커지는 수 하나다. 저장해 두면 이어서 뽑을 수 있다. */
const STEP = 0x6d2b79f5;
const dice = (p: { seed: number }) => () => {
  const x = random(p.seed)();
  p.seed = (p.seed + STEP) | 0;
  return x;
};
const freeze = (p: Play): Sim => {
  const { v, gear, trained, gained, rand, tiesTotal, note, tell, seen, january, ...rest } = p as Play & Record<string, unknown>;
  return { ...rest, ...Object.fromEntries(arrays.map((k) => [k, Array.from((p as unknown as Sim)[k])])) } as unknown as Sim;
};
export function thaw(sim: Sim): Play {
  const p = { v: new Float64Array(quantities.length), seen: [], january: false } as unknown as Play & { seed: number };
  world.init(p);
  Object.assign(p, structuredClone(sim), Object.fromEntries(arrays.map((k) => [k, Float64Array.from(sim[k])])));
  p.rand = dice(p);
  p.tiesTotal = () => tiesTotal(p.ties);
  world.regear(p);
  return p;
}
export function birth(when: Birth, seed: number): Sim {
  const at = { seed: seed | 0 };
  return freeze(Object.assign(born(rules, dice(at), when), at));
}
export const tiesTotal = (ties: number[]) => Math.min(TIES_MAX, ties.reduce((a, b) => a + b, TIES_START));

/** 능력치, 기술, 평가의 지금 값 */
export type Stats = Record<string, number>;
export const statsOf = ({ v }: Play): Stats => Object.fromEntries(quantities.map((q, i) => [q, v[i]]));

/** 무엇을 하고 난 뒤 달라진 것 */
export type Gains = { gold: number; changes: [name: string, by: number][]; items: string[]; notes: string[]; /** 싸운 기록 */ fights?: Clash[] };
/** 능력치는 아니지만 달라지면 알리는 것 */
const relations = [['아버지와의 관계', 'father'], ['큐브와의 관계', 'cube'], ['몸무게', 'weight']] as const;
/** sim을 되살려 fn을 하고, 다음 상태와 달라진 것을 함께 돌려준다. */
export function run<T>(sim: Sim, fn: (p: Play) => T): { sim: Sim; stats: Stats; gains: Gains; result: T } {
  const p = thaw(sim);
  const before = statsOf(p);
  const notes: string[] = [];
  p.note = (what) => notes.push(what);
  const fights: Clash[] = [];
  p.tell = (clash) => fights.push(clash);
  const result = fn(p);
  const stats = statsOf(p);
  const moved = (name: string) => Math.abs(stats[name] - before[name]) >= 0.05;
  const changes = quantities
    // 평가는 바탕 기술을 따라 움직이므로, 평가만 바로 달라졌을 때만 알린다.
    .filter((q, i) => moved(q) && (i < REPUTATION_AT || !reputationSkills[q].some(moved)))
    .map((q): [string, number] => [q, Math.round((stats[q] - before[q]) * 10) / 10]);
  for (const [name, key] of relations) { const n = Math.round((p[key] - sim[key]) * 10) / 10; if (n) changes.push([name, n]); }
  const items = Object.keys(p.items).filter((n) => p.items[n] > (sim.items[n] ?? 0));
  return { sim: freeze(p), stats, gains: { gold: Math.round(p.gold - sim.gold), changes, items, notes, ...(fights.length && { fights }) }, result };
}

const isNumbers = (x: unknown, length: number) => Array.isArray(x) && x.length === length && x.every((n) => typeof n === 'number' && Number.isFinite(n));
/** 저장된 계산 상태가 지금의 규칙과 맞는지 */
export function isSim(x: unknown): x is Sim {
  if (typeof x !== 'object' || x === null) return false;
  const s = x as Sim;
  const fields = Object.keys(reputationSkills).length;
  try {
    return isNumbers(s.own, REPUTATION_AT) && isNumbers(s.extra, REPUTATION_AT) && isNumbers(s.direct, fields) && isNumbers(s.minus, fields)
      && isNumbers(s.talent, fields) && isNumbers(s.counts, rules.moves.length) && isNumbers(s.ties, JESTER) && isNumbers(s.met, PRINCE + 1)
      && isNumbers([s.gold, s.month, s.age, s.trips, s.works, s.work], 6) && s.gold >= 0 && isNumbers([s.charm, s.height, s.weight, s.father, s.cube], 5) && s.diet in DIETS && ZODIACS.some((z) => z.name === s.zodiac)
      && isNumbers(Object.values(s.days), Object.keys(s.days).length) && isNumbers(s.cal.order, 11) && Number.isInteger(s.seed)
      && bloodTypes.some((b) => b.name === s.blood)
      && Object.values(s.worn).every((n) => s.items[n] > 0)
      && Object.values(statsOf(thaw(s))).every((n) => Number.isFinite(n) && n >= 0);
  } catch { return false; }
}
