// 밸런스 목표와 판정. 목표 범위는 문서에 없는 초안이며 화면에서 바꿀 수 있다.

import { endingGroups } from '../endings';
import { allReputations, MONTHS, REST } from './config';
import { intended } from './seek';
import type { Result } from './simulate';

/** 엔딩 id → 노렸을 때 성공한 비율 */
export type Seek = Record<string, number>;
export type Range = { min: number; max: number };

export type Goal = {
  key: string;
  name: string;
  /** 무엇을 재는지 */
  about: string;
  range: Range;
  /** 목표에서 이만큼까지 벗어나면 '아쉬움', 더 벗어나면 '벗어남' */
  near: number;
  unit: '%' | '개';
  /** 낮거나 높을 때 먼저 손볼 곳 */
  low: string;
  high: string;
  measure: (r: Result, s: Seek | null) => number | null;
};

/** 등급 → 엔딩 id. 'S / A'나 'B 이상'처럼 여러 등급에서 나오면 가장 낮은 등급으로 친다. */
export const gradeIds: Record<string, string[]> = { S: [], A: [], B: [], C: [], D: [] };
for (const e of endingGroups.flatMap((g) => g.endings)) {
  const lowest = e.grade?.match(/[SABCD]/g)?.sort((a, b) => 'SABCD'.indexOf(b) - 'SABCD'.indexOf(a))[0];
  if (lowest) gradeIds[lowest].push(e.id);
}
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const seekMean = (group: string) => (_: Result, s: Seek | null) => s && mean(gradeIds[group].map((id) => s[id])) * 100;

export const goals: Goal[] = [
  {
    key: 's', name: 'S등급 성공률', about: '용사·장군·여왕 등 S등급 7개를 노렸을 때 성공률의 평균. A등급의 노력에 이벤트·아이템 보너스까지 있어야 닿는다',
    range: { min: 1, max: 5 }, near: 2, unit: '%', measure: seekMean('S'),
    low: '이벤트 탭의 평가 보너스 상한을 올려 보세요.', high: '이벤트 탭의 평가 보너스 상한을 낮추고, 규칙의 평가 상한은 420 이하로 두세요.',
  },
  {
    key: 'a', name: 'A등급 성공률', about: '근위대장·마법사범·박사 등 A등급 7개를 노렸을 때 성공률의 평균',
    range: { min: 5, max: 15 }, near: 5, unit: '%', measure: seekMean('A'),
    low: '능력치 증가 배율을 올려 보세요.', high: '능력치 증가 배율을 낮춰 보세요.',
  },
  {
    key: 'b', name: 'B등급 성공률', about: '기사·마법사·학사 등 B등급을 노렸을 때 성공률의 평균',
    range: { min: 38, max: 52 }, near: 8, unit: '%', measure: seekMean('B'),
    low: '능력치 증가 배율을 올려 보세요.', high: '능력치 증가 배율을 낮추거나, 스트레스 감점을 더 일찍 시작해 보세요.',
  },
  {
    key: 'c', name: 'C등급 성공률', about: '정식 취업·점술사 등 C등급을 노렸을 때 성공률의 평균',
    range: { min: 63, max: 77 }, near: 8, unit: '%', measure: seekMean('C'),
    low: '능력치 증가 배율을 올려 보세요.', high: '스트레스 감점을 더 일찍 시작해 보세요.',
  },
  {
    key: 'd', name: 'D등급 성공률', about: '아르바이트·병사·마술사 등 D등급을 노렸을 때 성공률의 평균',
    range: { min: 83, max: 97 }, near: 8, unit: '%', measure: seekMean('D'),
    low: '스트레스 감점을 줄여 보세요.', high: '스트레스 감점을 더 일찍 시작해 보세요.',
  },
  {
    key: 'blocked', name: '노려도 안 되는 엔딩', about: '일부러 노려도 성공률이 3% 미만인 엔딩(S등급 제외)',
    range: { min: 0, max: 0 }, near: 3, unit: '개',
    measure: (_, s) => s && Object.entries(s).filter(([id, n]) => n < 0.03 && !gradeIds.S.includes(id)).length,
    low: '', high: '아래 엔딩 표에서 그 엔딩의 조건을 보고, 필요한 능력치를 올리는 행동을 강화해 보세요.',
  },
  {
    key: 'intent', name: '노린 대로 되는 정도', about: '전사형은 전사, 균형형은 만능처럼 성향에 맞는 계열로 끝난 비율의 평균',
    range: { min: 70, max: 95 }, near: 10, unit: '%',
    measure: (r) => {
      const list = Object.entries(intended).filter(([t]) => r.typeRuns[t]);
      return list.length ? mean(list.map(([t, gs]) => gs.reduce((n, g) => n + (r.byType[t][g] ?? 0), 0) / r.typeRuns[t])) * 100 : null;
    },
    low: '유형별 결과 표에서 엉뚱한 계열로 새는 유형을 찾아보세요. 업보나 예술이 끼어드는 경우가 많습니다.',
    high: '선택의 결과가 너무 뻔합니다. 행동에 부작용을 더해 보세요.',
  },
  {
    key: 'top', name: '가장 흔한 엔딩의 비율', about: '가장 많이 나온 직업 엔딩 하나가 차지하는 비율',
    range: { min: 0, max: 10 }, near: 5, unit: '%',
    measure: (r) => (Math.max(0, ...Object.entries(r.endings).filter(([id]) => id !== 'X01').map(([, n]) => n)) / r.runs) * 100,
    low: '', high: '그 엔딩으로 이어지는 행동의 증가량을 줄여 보세요. 플레이어 유형 비중의 영향도 큽니다.',
  },
  {
    key: 'fair', name: '네 평가의 성장 차이', about: '18세 평균에서 가장 높은 평가가 가장 낮은 평가보다 높은 정도',
    range: { min: 0, max: 15 }, near: 10, unit: '%',
    measure: (r) => {
      const last = r.monthly[MONTHS];
      if (!last.alive) return null;
      const list = allReputations.map((k) => last.reputations[k]);
      return Math.min(...list) > 0 ? (Math.max(...list) / Math.min(...list) - 1) * 100 : null;
    },
    low: '', high: '가장 높은 평가의 기술을 올리는 행동을 줄이거나, 낮은 쪽을 늘려 보세요.',
  },
  {
    key: 'success', name: '행동 성공률', about: '휴식을 뺀 근무와 교육의 성공률',
    range: { min: 75, max: 90 }, near: 5, unit: '%',
    measure: (r) => {
      const list = Object.entries(r.actions).filter(([n]) => n !== REST).map(([, a]) => a);
      const tries = list.reduce((n, a) => n + a.tries, 0);
      return tries ? (list.reduce((n, a) => n + a.wins, 0) / tries) * 100 : null;
    },
    low: '스트레스 감점을 줄이거나 휴식 효과를 키워 보세요.', high: '스트레스 감점을 더 일찍 시작하거나 더 크게 해 보세요.',
  },
  {
    key: 'sick', name: '질병인 달', about: '전체 달 가운데 질병 상태로 시작한 달',
    range: { min: 5, max: 15 }, near: 5, unit: '%', measure: (r) => r.sickRate * 100,
    low: '행동의 스트레스를 크게 올려 보세요.', high: '행동의 스트레스를 낮추거나 휴식 효과를 키워 보세요.',
  },
  {
    key: 'death', name: '사망', about: '18세 전에 숨진 비율',
    range: { min: 1, max: 5 }, near: 1, unit: '%', measure: (r) => ((r.endings.X01 ?? 0) / r.runs) * 100,
    low: '사망 위험 질병지수를 낮추거나 한 달 사망 확률을 올려 보세요.', high: '사망 위험 질병지수를 올리거나 휴식 효과를 키워 보세요.',
  },
];

export type Verdict = 'good' | 'near' | 'off';
export function check(goal: Goal, range: Range, value: number): { verdict: Verdict; advice: string } {
  const gap = Math.max(range.min - value, value - range.max);
  if (gap <= 0) return { verdict: 'good', advice: '' };
  return { verdict: gap <= goal.near ? 'near' : 'off', advice: value < range.min ? goal.low : goal.high };
}

export type GoalRanges = Record<string, Range>;
export const defaultRanges: GoalRanges = Object.fromEntries(goals.map((g) => [g.key, g.range]));
export function sanitizeRanges(raw: unknown): GoalRanges {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Record<string, Partial<Range> | null>;
  const pick = (n: unknown, d: number) => (typeof n === 'number' && Number.isFinite(n) ? n : d);
  return Object.fromEntries(goals.map((g) => [
    g.key, { min: pick(from[g.key]?.min, g.range.min), max: pick(from[g.key]?.max, g.range.max) },
  ]));
}
