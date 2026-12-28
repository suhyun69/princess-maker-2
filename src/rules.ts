// 출처: princess-maker-2-ending-system-analysis.md 1.3, 1.4, 2장, 3장의 진입 조건.
// 후일담(GOOD/NORMAL) 조건은 엔딩을 정하지 않으므로 제외한다.
// 결혼(3.1절)과, 사교·가사 계열에 걸린 특수 결혼 조건은 다루지 않는다.
//
// 갈림길(gates)이 계열을 정하고, 계열 안에서는 조건 노드(conditionGroups)가 엔딩을 정한다.
// 문구가 곧 id이므로 서로 달라야 한다. 'S등급'은 최고 평가 등급이 S라는 뜻이다.

import { HARP } from './castle';

const DEMON_KARMA = '업보 ≥ 500';
const KARMA = '도덕성 0 · 업보 ≥ 100 또는 도덕성 < 30 · 업보 ≥ 250';
const NO_KARMA = '업보 계열 조건 미충족';
const ART_TOP = '예술이 12개 기술 중 최고';
const NO_ART = '예술이 최고 기술이 아님';
/** 만능: 편차가 작아 최고 평가 등급으로 갈린다. */
const even = (grade: string) => `4대 평가치 편차 < 50 · ${grade}등급`;
/** 전문: 편차가 커서 가장 높은 평가로 갈린다. */
const lead = (reputation: string) => `4대 평가치 편차 ≥ 50 · ${reputation} 우세`;

const jobs = [
  '탁아소', '여관', '농장', '교회', '식당', '벌목', '미용실', '건축',
  '사냥', '묘지', '가정교사', '주점', '어둠의 주점', '밤의 전당',
];
const jobRule = (grade: string, job: string) => `${grade}등급 · 우세 근무 이력: ${job}`;
/** 근무가 기여하는 조건들 */
export const rulesOfJob = (job: string) => {
  if (!jobs.includes(job)) throw new Error(`엔딩에 없는 근무: ${job}`);
  return ['C', 'D'].map((grade) => jobRule(grade, job));
};
const jobRules = (grade: string) => [...jobs.map((job) => jobRule(grade, job)), `${grade}등급 · 근무 이력 요건 미충족`];

/** 이력이나 관계를 보는 조건들. 일부는 행동이 직접 기여한다(actions.ts). */
export const directRules = {
  harp: `화술 ≥ 80 · ${HARP} 보유`,
  painting: '지능 < 300 · 미술 교육 횟수 ≥ 무용 교육 횟수',
  dance: '지능 < 300 · 무용 교육 횟수 > 미술 교육 횟수',
  illness: '스트레스·체력에 따른 질병 악화로 생존 실패',
};

type ConditionGroup = {
  key: string;
  title: string;
  /** 색을 빌려 올 엔딩 그룹(endings.ts)의 key */
  endingKey: string;
  /** 이 그룹의 조건을 보기 전에 거치는 갈림길의 결과들 */
  after: string[];
  /** 엔딩 id → 그 엔딩의 조건들. 여럿이면 모두 충족해야 한다(AND). */
  endings: Record<string, string[]>;
};

const numbered = (prefix: string, rules: string[], from = 1): Record<string, string[]> =>
  Object.fromEntries(rules.map((rule, i) => [`${prefix}${String(i + from).padStart(2, '0')}`, [rule]]));

const topStat = (grade: string) => [
  `${grade}등급 · 지능 ≥ 도덕성·신앙심`,
  `${grade}등급 · 도덕성 > 지능, 도덕성 ≥ 신앙심`,
  `${grade}등급 · 신앙심 > 지능·도덕성`,
];

export const conditionGroups: ConditionGroup[] = [
  {
    key: 'demon', title: '마왕 엔딩', endingKey: 'karma', after: [DEMON_KARMA],
    endings: { K01: ['전사평가 ≥ 300', '마법평가 ≥ 200'] },
  },
  {
    key: 'karma', title: '업보 계열 엔딩', endingKey: 'karma', after: [KARMA],
    endings: numbered('K', [
      '전사평가 C 이상 · 기품 ≥ 200 · 매력 ≥ 200',
      '전사평가 C 이상 · 기품 ≥ 200 · 매력 < 200',
      '전사평가 C 이상 · 기품 < 200',
      '전사평가 D · 기품·매력 ≥ 200 · 화술·성품 ≥ 70',
      '전사평가 D · 매력 < 200 · 화술 ≥ 70',
      '전사평가 D · 고급창부·사기꾼 조건 미충족',
    ], 2),
  },
  {
    key: 'art', title: '예술 계열 엔딩', endingKey: 'art', after: [ART_TOP],
    endings: numbered('A', [directRules.harp, '지능 ≥ 300', directRules.painting, directRules.dance]),
  },
  {
    // 등급마다 다른 갈림길 결과에서 오므로 after 대신 아래 ruleNeeds에서 정한다.
    key: 'multi', title: '만능 상급 엔딩', endingKey: 'multi', after: [],
    endings: numbered('M', ['S등급 · 기품 ≥ 800', 'S등급 · 기품 < 800', ...topStat('A'), ...topStat('B')]),
  },
  { key: 'full', title: '만능 C급 엔딩', endingKey: 'full', after: [even('C')], endings: numbered('C', jobRules('C')) },
  { key: 'part', title: '만능 D급 엔딩', endingKey: 'part', after: [even('D')], endings: numbered('D', jobRules('D')) },
  {
    key: 'fighter', title: '전사 계열 엔딩', endingKey: 'fighter', after: [lead('전사평가')],
    endings: numbered('F', [
      'S등급 · 도덕성 ≥ 30 · 감수성 > 지능·신앙심',
      'S등급 · 도덕성 ≥ 30 · 용사의 감수성 조건 미충족',
      'A등급 · 도덕성 ≥ 30 · 기품 ≥ 100',
      'B등급 · 도덕성 ≥ 30 · 기품 ≥ 150',
      '도덕성 ≥ 30 · A등급은 기품 < 100, B등급은 기품 < 150',
      'C등급 · 도덕성 ≥ 30 또는 D등급 · 도덕성 ≥ 50',
      'C등급 · 도덕성 < 30 또는 D등급 · 도덕성 < 50',
      'B등급 이상 · 도덕성 < 30',
    ]),
  },
  {
    key: 'magic', title: '마법 계열 엔딩', endingKey: 'magic', after: [lead('마법평가')],
    endings: numbered('G', [
      'S등급 · 도덕성 ≥ 50 · 감수성 > 지능·신앙심',
      'S등급 · 도덕성 ≥ 50 · 마법용사의 감수성 조건 미충족',
      'A등급 · 도덕성 ≥ 50',
      'A등급 이상 · 도덕성 < 50',
      'B등급',
      'C등급',
      'D등급 · 기품 ≥ 100',
      'D등급 · 기품 < 100',
    ]),
  },
  {
    key: 'social', title: '사교 계열 엔딩', endingKey: 'social', after: [lead('사교평가')],
    endings: numbered('S', [
      'S등급 · 매력 < 500',
      'A등급 또는 S등급 · 매력 ≥ 500',
      'B등급 · 기품 ≥ 매력',
      'B등급 · 매력 > 기품',
      'C등급 · 지능 ≥ 감수성',
      'C등급 · 감수성 > 지능',
      'D등급 · 매력 ≥ 150',
      'D등급 · 매력 < 150',
    ]),
  },
  {
    key: 'house', title: '가사 계열 엔딩', endingKey: 'house', after: [lead('가사평가')],
    endings: numbered('H', ['가사평가 우세 (추가 조건 없음)']),
  },
  { key: 'over', title: '사망', endingKey: 'over', after: [], endings: numbered('X', [directRules.illness]) },
];

export const rulesOfGroup = (key: string) => [
  ...new Set(Object.values(conditionGroups.find((g) => g.key === key)!.endings).flat()),
];

/** 엔딩 id → 조건들. 여럿이면 모두 충족해야 한다. */
export const endingRules: Record<string, string[]> = Object.assign({}, ...conditionGroups.map((g) => g.endings));

type Gate = {
  key: string;
  /** 상자 제목 */
  boxTitle: string;
  title: string;
  /** 앞 갈림길의 결과나 조건 */
  after: string[];
  outputs: { rule: string; label: string }[];
};

const GRADES = ['S', 'A', 'B', 'C', 'D'];
/** 차례로 보는 갈림길(1.3절: 업보 → 예술 → 일반 평가치). 해당하지 않으면 다음으로 넘어간다. */
export const gates: Gate[] = [
  {
    key: 'karma', boxTitle: '1순위 · 업보 판정', title: '업보 계열인가?', after: [],
    outputs: [
      { rule: DEMON_KARMA, label: DEMON_KARMA },
      { rule: KARMA, label: KARMA },
      { rule: NO_KARMA, label: '아니요 → 예술 판정' },
    ],
  },
  {
    key: 'art', boxTitle: '2순위 · 예술 판정', title: '예술 계열인가?', after: [NO_KARMA],
    outputs: [
      { rule: ART_TOP, label: ART_TOP },
      { rule: NO_ART, label: '아니요 → 평가 판정' },
    ],
  },
  {
    key: 'reputation', boxTitle: '3순위 · 평가 판정', title: '4대 평가치의 편차와 최고 평가는?', after: [NO_ART],
    outputs: [
      ...GRADES.map((g) => ({ rule: even(g), label: `편차 < 50 · 최고 평가 ${g}등급` })),
      ...['전사평가', '마법평가', '사교평가', '가사평가'].map((r) => ({ rule: lead(r), label: `편차 ≥ 50 · ${r} 우세` })),
    ],
  },
];

/** 규칙 → 그보다 먼저 거치는 규칙들 */
export const ruleNeeds = new Map<string, string[]>([
  ...gates.flatMap((g) => g.outputs.map((o) => [o.rule, g.after] as const)),
  ...conditionGroups.flatMap((g) => rulesOfGroup(g.key).map((rule) => [rule, g.after] as const)),
  ...rulesOfGroup('multi').map((rule) => [rule, [even(rule[0])]] as const),
].map(([rule, needs]) => [rule, [...needs]]));
