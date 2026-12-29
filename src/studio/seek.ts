// 특정 엔딩을 노리는 플레이어. 엔딩마다 지금 상태에서 채워야 할 범위를 정하고,
// 그 범위에 가장 가까워지는 행동을 고른다. 판정 조건은 judge.ts와 같고, 경계에서 조금 여유를 둔다.

import type { Config, Rules } from './config';
import { allReputations } from './config';
import { jobOrder } from './judge';
import { endingGroups } from '../endings';
import { reputationSkills } from '../stats';
import type { Value } from '../../wiki/시뮬레이션/실행/world.mjs';
import { after, canMeet, compile, costOf, fitOf, gainOf, indexOf, JESTER, meetForTies, pickWeighted, play, quantities, REPUTATION_AT, seeded, type Play } from './simulate';

export const seekable = endingGroups.flatMap((g) => g.endings.map((e) => e.id)).filter((id) => id !== 'X01');

type Range = {
  lo: Float64Array;
  hi: Float64Array;
  /** 가장 높아야 하는 근무 이력. 'none'은 취업 요건을 채우면 안 된다는 뜻 */
  job?: string;
  /** 앞의 교육을 뒤의 교육보다 많이 해야 한다. */
  prefer?: [string, string];
  /** 왕가의 하프가 필요하다. */
  harp?: boolean;
};

const ART = indexOf.예술;
const SENSE = indexOf.감수성;
const basics = ['체력', '근력', '지능', '기품', '매력', '도덕성', '신앙심'].map((q) => indexOf[q]);
const otherSkills = Object.values(reputationSkills).flat().filter((s) => s !== '예술').map((s) => indexOf[s]);
const gradeRange: Record<string, [number, number]> = {
  S: [421, Infinity], A: [381, 420], B: [311, 380], C: [211, 310], D: [0, 210],
};
const MARGIN = 5;
/** 가출하지 않게 감수성보다 높여 두는 폭 */
const ROOM = 15;
/** 근무를 준비할 때 견딜 생각을 하는 스트레스 */
const STRESS_ROOM = 40;
/** 근무의 조건을 갖추는 일을 그 근무를 하는 것에 견준 가치 */
const PREPARE = 0.8;

type Plan = (v: Float64Array, r: Range, rules: Pick<Rules, 'evenS' | 'evenA' | 'evenB' | 'evenC'>) => void;
const lo = (r: Range, q: string, n: number) => { r.lo[indexOf[q]] = n; };
const hi = (r: Range, q: string, n: number) => { r.hi[indexOf[q]] = n; };
const get = (v: Float64Array, q: string) => v[indexOf[q]];
const above = (r: Range, v: Float64Array, q: string, others: string[]) =>
  lo(r, q, Math.max(...others.map((o) => get(v, o))) + MARGIN);

/** 업보 계열과 예술 계열로 빠지지 않게 한다. */
const ordinary: Plan = (v, r) => {
  lo(r, '도덕성', 30 + MARGIN);
  hi(r, '업보', 450);
  let top = otherSkills[0];
  for (const i of otherSkills) if (v[i] > v[top]) top = i;
  r.hi[ART] = v[top];
  // 예술이 가장 높으면, 그다음으로 높은 기술을 예술보다 올려 예술 계열을 벗어난다.
  if (v[ART] > v[top]) r.lo[top] = v[ART] + 1;
};
/** 도덕성이 낮아야 하는 엔딩. 업보를 낮게 두어 업보 계열을 피한다. */
const immoral = (r: Range, below: number) => {
  lo(r, '도덕성', 0);
  hi(r, '도덕성', below - MARGIN);
  hi(r, '업보', 90);
};
const lead = (reputation: string, grade: string | null, more: Plan = () => {}): Plan => (v, r, rules) => {
  ordinary(v, r, rules);
  const top = REPUTATION_AT + allReputations.indexOf(reputation);
  let low = Infinity;
  for (let i = REPUTATION_AT; i < v.length; i++) if (i !== top) low = Math.min(low, v[i]);
  const [from, to] = grade ? gradeRange[grade] : [0, Infinity];
  r.lo[top] = Math.max(from + MARGIN, low + 50 + MARGIN);
  r.hi[top] = to - MARGIN;
  const ceiling = Math.max(v[top], r.lo[top]) - MARGIN;
  for (let i = REPUTATION_AT; i < v.length; i++) if (i !== top) r.hi[i] = ceiling;
  more(v, r, rules);
};
const even = (grade: string, more: Plan = () => {}): Plan => (v, r, rules) => {
  const { evenS, evenA, evenB, evenC } = rules;
  ordinary(v, r, rules);
  const floor: Record<string, number> = { S: evenS, A: evenA, B: evenB, C: evenC, D: 0 };
  const from = floor[grade];
  const to = Math.min(...Object.values(floor).filter((n) => n > from), Infinity) - 1;
  let top = REPUTATION_AT;
  for (let i = REPUTATION_AT + 1; i < v.length; i++) if (v[i] > v[top]) top = i;
  const target = Math.max(from + MARGIN, v[top]);
  for (let i = REPUTATION_AT; i < v.length; i++) {
    r.lo[i] = i === top ? target : target - 50 + 2 * MARGIN;
    r.hi[i] = to - MARGIN;
  }
  more(v, r, rules);
};
const karma = (more: Plan): Plan => (v, r, rules) => {
  hi(r, '도덕성', 30 - MARGIN);
  lo(r, '업보', 250 + MARGIN);
  hi(r, '업보', 490);
  more(v, r, rules);
};
const art = (more: Plan): Plan => (v, r, rules) => {
  ordinary(v, r, rules);
  let top = 0;
  for (const i of otherSkills) { top = Math.max(top, v[i]); r.hi[i] = 90; }
  r.lo[ART] = top + MARGIN;
  r.hi[ART] = Infinity;
  more(v, r, rules);
};
const wise = (v: Float64Array, r: Range) => above(r, v, '지능', ['도덕성', '신앙심']);
const just = (v: Float64Array, r: Range) => above(r, v, '도덕성', ['지능', '신앙심']);
const devout = (v: Float64Array, r: Range) => above(r, v, '신앙심', ['지능', '도덕성']);
const sensitive = (v: Float64Array, r: Range) => above(r, v, '감수성', ['지능', '신앙심']);
const rational = (v: Float64Array, r: Range) => above(r, v, '지능', ['감수성']);

const plans: Record<string, Plan> = {
  K01: (_, r) => { lo(r, '업보', 505); lo(r, '전사평가', 305); lo(r, '마법평가', 205); },
  K02: karma((_, r) => { lo(r, '전사평가', 216); lo(r, '기품', 205); lo(r, '매력', 205); }),
  K03: karma((_, r) => { lo(r, '전사평가', 216); lo(r, '기품', 205); hi(r, '매력', 195); }),
  K04: karma((_, r) => { lo(r, '전사평가', 216); hi(r, '기품', 195); }),
  K05: karma((_, r) => { hi(r, '전사평가', 205); lo(r, '기품', 205); lo(r, '매력', 205); lo(r, '화술', 72); lo(r, '성품', 72); }),
  K06: karma((_, r) => { hi(r, '전사평가', 205); hi(r, '매력', 195); lo(r, '화술', 72); }),
  K07: karma((_, r) => { hi(r, '전사평가', 205); hi(r, '화술', 65); }),
  A01: art((_, r) => { lo(r, '화술', 82); hi(r, '화술', Infinity); r.harp = true; }),
  A02: art((_, r) => lo(r, '지능', 305)),
  A03: art((_, r) => { hi(r, '지능', 290); r.prefer = ['미술 교육', '무용 교육']; }),
  A04: art((_, r) => { hi(r, '지능', 290); r.prefer = ['무용 교육', '미술 교육']; }),
  M01: even('S', (_, r) => lo(r, '기품', 805)),
  M02: even('S', (_, r) => hi(r, '기품', 790)),
  M03: even('A', wise), M04: even('A', just), M05: even('A', devout),
  M06: even('B', wise), M07: even('B', just), M08: even('B', devout),
  F01: lead('전사평가', 'S', sensitive),
  F02: lead('전사평가', 'S', rational),
  F03: lead('전사평가', 'A', (_, r) => lo(r, '기품', 105)),
  F04: lead('전사평가', 'B', (_, r) => lo(r, '기품', 155)),
  F05: lead('전사평가', 'B', (_, r) => hi(r, '기품', 145)),
  F06: lead('전사평가', 'C'),
  F07: lead('전사평가', 'C', (_, r) => immoral(r, 30)),
  F08: lead('전사평가', 'B', (_, r) => immoral(r, 30)),
  G01: lead('마법평가', 'S', (v, r) => { lo(r, '도덕성', 55); if (get(v, '마법평가') >= 280) sensitive(v, r); }),
  G02: lead('마법평가', 'S', (v, r) => { lo(r, '도덕성', 55); rational(v, r); }),
  // 도덕성은 필요한 만큼만 올리고, 항마력도 함께 오르는 신학으로 신앙심을 올린다.
  G03: lead('마법평가', 'A', (_, r) => { lo(r, '도덕성', 55); hi(r, '도덕성', 120); }),
  G04: lead('마법평가', 'A', (_, r) => immoral(r, 50)),
  G05: lead('마법평가', 'B'), G06: lead('마법평가', 'C'),
  G07: lead('마법평가', 'D', (_, r) => lo(r, '기품', 105)),
  G08: lead('마법평가', 'D', (_, r) => hi(r, '기품', 95)),
  // S등급의 보너스는 댄스대회에서 얻으므로 우승할 만큼 매력을 올린다.
  S01: lead('사교평가', 'S', (_, r) => { lo(r, '매력', 205); hi(r, '매력', 490); }),
  S02: lead('사교평가', 'A'),
  S03: lead('사교평가', 'B', (v, r) => above(r, v, '기품', ['매력'])),
  // 예의범절을 배우다 보면 기품도 상한까지 오르므로 매력보다 낮게 둔다.
  S04: lead('사교평가', 'B', (v, r) => { above(r, v, '매력', ['기품']); hi(r, '기품', Math.max(100, get(v, '매력') - 30)); }),
  S05: lead('사교평가', 'C', rational),
  S06: lead('사교평가', 'C', (v, r) => above(r, v, '감수성', ['지능'])),
  // 매력은 무용으로 오르는데 예술도 함께 오른다. 예술이 최고 기술이 되지 않게 예의범절을 같이 올린다.
  S07: lead('사교평가', 'D', (_, r) => { lo(r, '매력', 155); lo(r, '예의범절', 62); }),
  S08: lead('사교평가', 'D', (_, r) => hi(r, '매력', 145)),
  H01: lead('가사평가', null),
};
for (const grade of ['C', 'D']) {
  [...jobOrder, 'none'].forEach((job, i) => {
    plans[`${grade}${String(i + 1).padStart(2, '0')}`] = even(grade, (_, r) => { r.job = job; });
  });
}
for (const id of seekable) if (!plans[id]) throw new Error(`노리는 방법이 없는 엔딩: ${id}`);

/** 엔딩마다 runs번씩 노려 보고 성공한 비율을 돌려준다. */
export function seek(
  config: Config, runs: number, seed: number, ids = seekable, onMiss?: (id: string, ending: string) => void,
): Record<string, number> {
  const c = compile(config);
  const { moves, reputationOf } = c;
  const { rules, players } = config;
  // 한 번에 가장 많이 오르는 양. 능력치마다 크기가 달라 '행동 몇 번어치인가'로 바꿔 비교한다.
  const best = quantities.map(() => 0);
  const gain = new Float64Array(quantities.length);
  const touched: number[] = [];
  const measure = (p: Play | null, i: number) => {
    for (const q of touched) gain[q] = 0;
    touched.length = 0;
    const m = moves[i];
    for (let k = 0; k < m.at.length; k++) {
      const q = m.at[k];
      // 교육은 처음 단계에서 적게 배우므로, 고를 때는 적어도 네 단계의 평균만큼은 배운다고 본다.
      const n = p ? after(c, p, q, m.by[k] > 0 ? Math.max(m.by[k], gainOf(p, m, k)) : gainOf(p, m, k)) - p.own[q] : m.by[k];
      gain[q] = n;
      touched.push(q);
      if (reputationOf[q] >= 0) {
        const r = REPUTATION_AT + reputationOf[q];
        if (!touched.includes(r)) touched.push(r);
        gain[r] += n * rules.reputationRate;
      }
    }
  };
  moves.forEach((_, i) => { measure(null, i); for (const q of touched) best[q] = Math.max(best[q], gain[q]); });
  const unit = best.map((b) => 1 / (b || 10));
  const byName = Object.fromEntries(moves.map((m, i) => [m.name, i]));

  const range: Range = { lo: new Float64Array(quantities.length), hi: new Float64Array(quantities.length) };
  const outside = (q: number, x: number) => Math.max(0, range.lo[q] - x, x - range.hi[q]);

  const jobValue = (p: Play, i: number) => {
    const { job, jobWeight } = moves[i];
    if (!range.job || !job) return 0;
    const score = p.jobScores[job] ?? 0;
    if (range.job === 'none') return score + jobWeight >= rules.jobScoreMin ? -5 : -score / rules.jobScoreMin / 2;
    let rival = 0;
    for (const [k, n] of Object.entries(p.jobScores)) if (k !== range.job) rival = Math.max(rival, n);
    const own = p.jobScores[range.job] ?? 0;
    if (job === range.job) return own < Math.max(rules.jobScoreMin, rival + 1) ? 1 : 0;
    // 목표 직업의 이력을 앞지르면 그만큼 더 일해야 한다.
    return score + jobWeight >= Math.max(own, rules.jobScoreMin) ? -1 : 0;
  };

  // 능력치가 그대로면 범위도 그대로다.
  let aimed: [string, Play | null, number] = ['', null, -1];
  const aim = (id: string, p: Play) => {
    if (aimed[0] === id && aimed[1] === p && aimed[2] === p.stamp) return;
    aimed = [id, p, p.stamp];
    range.lo.fill(0);
    range.hi.fill(Infinity);
    range.job = undefined;
    range.prefer = undefined;
    range.harp = undefined;
    plans[id](p.v, range, rules);
    // 감수성이 기본 능력치 가운데 가장 높으면 가출한다. 가까워지면 그다음으로 높은 능력치를 함께 올린다.
    let next = basics[0];
    for (const q of basics) if (p.v[q] > p.v[next]) next = q;
    if (p.v[SENSE] > p.v[next] - ROOM) range.lo[next] = Math.max(range.lo[next], p.v[SENSE] + ROOM);
  };
  const { jester } = config.castle;
  const SOCIAL = indexOf.사교평가;
  /** 어릿광대를 만나면 목표에 얼마나 가까워지는지 */
  const jesterValue = (p: Play) =>
    (outside(SENSE, p.v[SENSE]) - outside(SENSE, p.v[SENSE] + jester.sense)) * unit[SENSE]
    + (outside(SOCIAL, p.v[SOCIAL]) - outside(SOCIAL, Math.max(0, p.v[SOCIAL] - jester.social))) * unit[SOCIAL];

  /** 아이템이나 이벤트로 달라지는 양이 목표에 얼마나 다가가는지. 행동과 같은 단위(행동 몇 번어치)로 잰다. */
  const valueOf = (id: string, p: Play): Value => (list) => {
    aim(id, p);
    let sum = 0;
    for (const [q, n] of list) {
      sum += (outside(q, p.v[q]) - outside(q, p.v[q] + n)) * unit[q];
      // 명장의 붓처럼 한 번에 크게 오르는 것은, 예술 계열로 빠지게 만들면 받지 않는다.
      if (q === SENSE && n > 0 && c.world.life.restless(p, n)) sum -= 5;
      if (q === ART && n > 0 && p.v[ART] + n > range.hi[ART]) sum -= 50;
    }
    return sum;
  };

  const out: Record<string, number> = {};
  for (const id of ids) {
    let wins = 0;
    for (let run = 0; run < runs; run++) {
      const { ending } = play(c, seeded(seed, run), (p) => ({ value: valueOf(id, p), care: 100 - players.slip, meet: () => {
        if (!canMeet(c, p, JESTER)) return meetForTies(c, p);
        aim(id, p);
        const wanted = range.harp ? p.met[JESTER] < jester.harpAt : p.met[JESTER] < jester.harpAt - 1 && jesterValue(p) > 1e-9;
        return wanted ? JESTER : meetForTies(c, p);
      }, choose: () => {
        const slip = p.rand() * 100 < players.slip;
        aim(id, p);
        const value = (i: number) => {
          measure(p, i);
          let sum = jobValue(p, i);
          for (const q of touched) sum += (outside(q, p.v[q]) - outside(q, p.v[q] + gain[q])) * unit[q];
          // 감수성이 가장 높아져 가출할 행동은 피한다.
          if (gain[SENSE] > 0 && c.world.life.restless(p, gain[SENSE])) sum -= 5;
          if (range.prefer) {
            const [more, less] = range.prefer;
            const ahead = p.counts[byName[more]] - p.counts[byName[less]];
            if (moves[i].name === less && ahead <= 1) sum -= 5;
            if (moves[i].name === more && ahead <= 0) sum += 1;
          }
          return sum;
        };
        const values = moves.map((_, i) => value(i));
        // 조건이 모자란 근무는 성공할 만큼만 값을 친다. 가장 아쉬운 근무 하나는 그 조건을 갖추는 행동에 값을 더 준다.
        let [closed, most] = [-1, 1e-9];
        moves.forEach((m, i) => {
          if (values[i] <= 0) return;
          const fit = fitOf(c, p, m);
          const lost = values[i] * (1 - fit);
          values[i] *= fit;
          if (lost > most) [closed, most] = [i, lost];
        });
        if (closed >= 0) moves[closed].needs.forEach((q, k) => {
          const short = moves[closed].least[k] + STRESS_ROOM * rules.needStress - p.v[q];
          if (short > 0) moves.forEach((m, i) => { if (m.at.includes(q)) { measure(p, i); values[i] += Math.max(0, Math.min(short, gain[q])) * unit[q] * most * PREPARE * fitOf(c, p, m); } });
        });
        const affordable = (i: number) => p.gold + Math.min(0, costOf(c, p, moves[i])) >= 0;
        let top = -1;
        for (let i = 0; i < moves.length; i++) if (values[i] > 1e-9 && (top < 0 || values[i] > values[top])) top = i;
        // 조건을 다 채웠으면 쉬면서 유지한다.
        const [trip, worth] = c.world.bestTrip(p, valueOf(id, p));
        if (trip && !slip && worth > 1e-9 && (top < 0 || worth > values[top])) return trip;
        if (top < 0) return -1;
        if (slip) return pickWeighted(c, p, () => 1);
        if (affordable(top)) return top;
        // 하고 싶은 교육비가 모자라면, 목표를 덜 해치면서 돈을 버는 행동을 고른다.
        let earn = -1;
        let bestEarn = -Infinity;
        for (let i = 0; i < moves.length; i++) {
          const fit = fitOf(c, p, moves[i]);
          if (!affordable(i) || !fit) continue;
          const need = costOf(c, p, moves[top]);
          const worth = values[i] - (need && costOf(c, p, moves[i]) / need) * 0.5 * (moves[i].gold > 0 ? fit : 1);
          if (worth > bestEarn) [earn, bestEarn] = [i, worth];
        }
        return earn;
      } }));
      if (ending === id) wins++;
      else onMiss?.(id, ending);
    }
    out[id] = wins / runs;
  }
  return out;
}

export const intended: Record<string, string[]> = {
  balance: ['multi', 'full', 'part'], fighter: ['fighter'], magic: ['magic'], social: ['social'],
  house: ['house'], art: ['art'], karma: ['karma'],
};
