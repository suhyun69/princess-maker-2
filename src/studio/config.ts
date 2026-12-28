// 밸런싱 스튜디오가 조정하는 수치.
// 문서에는 변화의 방향만 있고 양은 없다. 아래 기본값은 '문서:'라고 적은 것 말고는 모두 임의로 정한 가정값이다.

import { actions } from '../actions';
import { courtiers, jester, prince } from '../castle';
import { reputations, stats } from '../stats';

export type ActionConfig = {
  /** 성공했을 때 능력치 → 변화량. 스트레스는 따로 둔다. */
  effects: Record<string, number>;
  /** 성공 여부와 관계없이 쌓이는 스트레스 */
  stress: number;
  /** 받는 돈(+)이나 드는 돈(−) */
  gold: number;
  /** 근무 이력 점수의 가중치. 근무가 아니면 없다. */
  jobWeight?: number;
};

export type Rules = {
  /** 한 달에 하는 행동 수. 사용자가 정한 값은 3이다(88개월 × 3 = 264회). */
  actionsPerMonth: number;
  startGold: number;
  growth: number;
  /** 기술이 상한에 가까울수록 덜 오르는 정도. 증가량에 (1 − 기술/상한)의 이 제곱을 곱한다. 0이면 늘 같다. */
  slowdown: number;
  basicMax: number;
  skillMax: number;
  reputationRate: number;
  /** 행동만으로 얻을 수 있는 평가의 상한. 420이면 S등급(421)에는 이벤트·아이템 보너스가 있어야 닿는다. */
  reputationCap: number;
  /** 만능 계열이 A·B·C등급이 되는 최고 평가. 문서의 기준은 다른 계열과 같은 381, 311, 211이다. */
  /** 만능 계열이 S등급이 되는 최고 평가. 문서의 기준은 421이다. */
  evenS: number;
  evenA: number;
  evenB: number;
  evenC: number;
  /** 플레이마다 네 분야(전투·마법·사교·가사)의 기술이 자라는 속도가 다른 정도(±%) */
  talentSpread: number;
  stressFrom: number;
  stressPenalty: number;
  minSuccess: number;
  sickFrom: number;
  sickPenalty: number;
  deathFrom: number;
  deathChance: number;
  badFrom: number;
  badPenalty: number;
  jobScoreMin: number;
};

export type PlayerConfig = {
  /** 유형별 비중. 합으로 나눠 비율을 정한다. */
  shares: Record<string, number>;
  /** 목표에 맞는 행동을 고를 가중치(다른 행동은 1) */
  focus: number;
  /** 같은 유형 안에서 사람마다 취향이 갈리는 정도 */
  variety: number;
  /** 쉬기로 하는 스트레스와 그 개인차 */
  restAt: number;
  restSpread: number;
  /** 특정 엔딩을 노리는 플레이어가 목표와 상관없는 행동을 하는 비율(%) */
  slip: number;
};

export type CastleConfig = {
  /** 한 달에 만나는 사람 수. 일정 칸은 쓰지 않는다. 0이면 왕궁에 가지 않는다. */
  visits: number;
  people: Record<string, { manners: number; per: number; once: number; total: number }>;
  jester: { speech: number; sense: number; social: number; harpAt: number };
  prince: { bond: number };
};

/** 아이템과 이벤트의 수치. 효과와 조건은 위키를 따르고, 자료에 없는 값만 여기서 정한다. */
export type WorldConfig = {
  /** 1이면 아이템·이벤트·무사수행·수확제를 넣고, 0이면 행동과 왕궁만 계산한다. */
  use: number;
  bonusCap: number;
  stack: number;
  discount: number;
  reserve: number;
  rich: number;
  /** 유형별 플레이어가 한 칸마다 무사수행을 떠날 확률(%) */
  trip: number;
  /** 떠날 마음이 드는 최소 승률(%) */
  dare: number;
  /** 요정·엘프의 영목·마왕을 한 해에 만나는 횟수 */
  yearly: number;
  hunt: number;
  east: number;
  south: number;
  north: number;
  west: number;
  bounty: number;
  god: number;
  devil: number;
  grant: number;
  prize: number;
  /** 왕국 예술제의 상금 */
  artPrize: number;
  /** 무술대회에서 한 번 이길 때마다 받는 상금의 최대 */
  fightPrize: number;
  grace: number;
  fightLine: number;
  cookLine: number;
  danceLine: number;
  artLine: number;
  fightRep: number;
  cookRep: number;
  danceRep: number;
  artRep: number;
};

export type Config = {
  actions: Record<string, ActionConfig>;
  start: Record<string, number>;
  /** 시작 능력치의 개인차(±) */
  startSpread: number;
  rules: Rules;
  players: PlayerConfig;
  castle: CastleConfig;
  world: WorldConfig;
};

/** 8년 96개월에서 수확제 8개월을 뺀 달 수 */
export const MONTHS = 88;
export const REST = '휴식·바캉스';

/** 문서 4.1: 혈액형별 월간 효과 */
export const bloodTypes: { name: string; monthly: Record<string, number> }[] = [
  { name: 'A', monthly: { 도덕성: 3, 스트레스: 2 } },
  { name: 'B', monthly: { 스트레스: -2 } },
  { name: 'O', monthly: {} },
  { name: 'AB', monthly: { 감수성: 2 } },
];

/** 플레이어 유형. target은 우선해서 올리려는 능력치·기술이다. */
export const playerTypes: { key: string; name: string; hint: string; target?: string[] }[] = [
  { key: 'random', name: '무작위', hint: '행동을 고르게 고른다' },
  { key: 'balance', name: '균형', hint: '가장 낮은 평가를 올리려 한다' },
  { key: 'fighter', name: '전사', hint: '전투 기술을 올리려 한다', target: ['전투기술', '공격력', '방어력'] },
  { key: 'magic', name: '마법', hint: '마법 기술을 올리려 한다', target: ['마법기술', '마력', '항마력'] },
  { key: 'social', name: '사교', hint: '예의범절과 화술을 올리려 한다', target: ['예의범절', '화술'] },
  { key: 'house', name: '가사', hint: '가사 기술을 올리려 한다', target: ['요리', '청소세탁', '성품'] },
  { key: 'art', name: '예술', hint: '예술을 올리려 한다', target: ['예술'] },
  { key: 'job', name: '한 직업', hint: '근무 하나를 골라 계속한다' },
  { key: 'karma', name: '일탈', hint: '업보가 쌓이는 행동을 한다', target: ['업보'] },
];

const work = (gold: number, stress: number, effects: Record<string, number>, jobWeight = 1): ActionConfig =>
  ({ effects, stress, gold, jobWeight });
const study = (cost: number, stress: number, effects: Record<string, number>): ActionConfig =>
  ({ effects, stress, gold: -cost });

export const defaultConfig: Config = {
  actions: {
    '농장 근무': work(60, 6, { 체력: 6, 근력: 5, 기품: -2 }),
    '벌목 근무': work(80, 8, { 근력: 9, 기품: -3 }),
    '탁아소 근무': work(50, 6, { 감수성: 6, 매력: -2 }),
    '교회 근무': work(20, 3, { 도덕성: 6, 신앙심: 6, 업보: -6 }),
    '여관 근무': work(60, 5, { 청소세탁: 4, 전투기술: -1 }),
    '식당 근무': work(60, 5, { 요리: 4, 전투기술: -1 }),
    '미용실 근무': work(70, 6, { 감수성: 6, 근력: -2 }),
    '건축 근무': work(80, 8, { 체력: 8, 매력: -3 }),
    '사냥 근무': work(70, 7, { 체력: 5, 전투기술: 2, 업보: 4, 매력: -2 }),
    // 가중치 1.4와 2는 문서 2.4의 설명용 예시에서 가져왔다.
    '묘지 근무': work(70, 7, { 감수성: 5, 항마력: 2, 매력: -2 }, 1.4),
    '가정교사 근무': work(80, 8, { 도덕성: 6, 매력: -2 }, 2),
    '주점 근무': work(80, 8, { 요리: 2, 화술: 3, 지능: -3 }),
    // 두 근무의 효과는 문서 표에 없다. 2.1의 '특정 근무 → 업보 증가'만 반영했다.
    '어둠의 주점 근무': work(110, 10, { 업보: 6, 도덕성: -4 }),
    '밤의 전당 근무': work(130, 12, { 업보: 8, 도덕성: -5 }),
    '집안일': { effects: { 요리: 2, 청소세탁: 2, 성품: 3, 감수성: -1 }, stress: 3, gold: 0 },
    '검술 교육': study(60, 6, { 전투기술: 3, 공격력: 5 }),
    '격투술 교육': study(60, 6, { 전투기술: 3, 방어력: 5 }),
    '전략 교육': study(70, 0, { 지능: 8, 전투기술: 2, 감수성: -2 }),
    '마법 교육': study(80, 6, { 마법기술: 5, 마력: 5 }),
    '신학 교육': study(60, 4, { 지능: 6, 신앙심: 8, 항마력: 4 }),
    '자연과학 교육': study(70, 0, { 지능: 12, 신앙심: -3, 항마력: -1 }),
    '시문학 교육': study(60, 5, { 지능: 6, 감수성: 8, 예술: 2 }),
    '예법 교육': study(70, 6, { 기품: 12, 예의범절: 5 }),
    '미술 교육': study(80, 5, { 예술: 5, 감수성: 8 }),
    '무용 교육': study(80, 6, { 예술: 4, 체력: 4, 매력: 10 }),
    [REST]: { effects: {}, stress: -35, gold: -20 },
  },
  start: {
    체력: 40, 근력: 30, 지능: 30, 기품: 30, 매력: 30, 도덕성: 40, 신앙심: 30, 감수성: 30, 업보: 0, 스트레스: 0,
    전투기술: 10, 공격력: 10, 방어력: 10, 마법기술: 10, 마력: 10, 항마력: 10,
    예의범절: 10, 예술: 10, 화술: 10, 요리: 10, 청소세탁: 10, 성품: 10,
  },
  startSpread: 10,
  rules: {
    actionsPerMonth: 3, startGold: 500, growth: 1, slowdown: 0, basicMax: 999, skillMax: 100, reputationRate: 1.5, reputationCap: 999, evenS: 421, evenA: 381, evenB: 311, evenC: 211, talentSpread: 0,
    stressFrom: 40, stressPenalty: 1, minSuccess: 10,
    sickFrom: 1, sickPenalty: 20, deathFrom: 40, deathChance: 20, badFrom: 30, badPenalty: 20,
    // 문서 2.4: 가중 점수 10 이상
    jobScoreMin: 10,
  },
  players: {
    shares: Object.fromEntries(playerTypes.map((t) => [t.key, 1])),
    focus: 10, variety: 0.8, restAt: 50, restSpread: 20, slip: 20,
  },
  castle: {
    // 표에는 만나는 횟수가 없다. 게임 화면의 규칙(성에서는 한 달에 한 사람)과 맞췄다.
    visits: 1,
    people: Object.fromEntries(courtiers.map(({ name, manners, per, once, total }) => [name, { manners, per, once, total }])),
    jester: { speech: jester.speech, sense: jester.sense, social: jester.social, harpAt: jester.harpAt },
    prince: { bond: prince.bond },
  },
  world: {
    use: 1, bonusCap: 150, stack: 1, reserve: 200, rich: 3000, trip: 8, dare: 40, yearly: 1,
    // 위키: 인맥 100마다 5%, 1월마다 500G, 기품 +10~20
    discount: 5, grant: 500, grace: 15,
    // 이길 확률이 절반이 되는 전투력. 위키에는 지역의 순서만 있다.
    east: 80, south: 140, north: 210, west: 280, bounty: 40, god: 380, hunt: 60, devil: 25,
    // 요리는 NPC 100~120점, 예술제는 미술 강사의 최고점이 자료의 값이다. 무술과 댄스의 기준은 가정이다.
    fightLine: 260, cookLine: 110, danceLine: 200, artLine: 95, prize: 3000, artPrize: 4000, fightPrize: 300,
    fightRep: 20, cookRep: 40, danceRep: 40, artRep: 30,
  },
};

// 문서에서 옮긴 행동 목록(actions.ts)과 어긋나면 바로 알 수 있게 한다.
for (const a of actions) {
  const c = defaultConfig.actions[a.name];
  if (!c) throw new Error(`기본 수치가 없는 행동: ${a.name}`);
  const signed: Record<string, number> = { ...c.effects, 스트레스: c.stress };
  for (const [names, sign] of [[a.up ?? [], 1], [a.down ?? [], -1]] as const) {
    for (const n of names) if (Math.sign(signed[n] ?? 0) !== sign) throw new Error(`${a.name}의 ${n} 방향이 문서와 다름`);
  }
}

export const allStats = stats;
export const allReputations = reputations;

/** 저장했거나 불러온 값에서 아는 항목의 올바른 숫자만 받아들이고 나머지는 기본값으로 채운다. */
export function sanitize(raw: unknown): Config {
  const obj = (x: unknown) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {});
  const numbers = <T extends object>(base: T, from: unknown): T =>
    Object.fromEntries(Object.entries(base).map(([k, d]) => {
      const n = obj(from)[k];
      return [k, typeof n === 'number' && Number.isFinite(n) ? n : d];
    })) as T;
  const r = obj(raw);
  const d = defaultConfig;
  const { shares, ...habits } = d.players;
  const rules = numbers(d.rules, r.rules);
  const castle = obj(r.castle);
  return {
    actions: Object.fromEntries(Object.entries(d.actions).map(([name, base]) => {
      const from = obj(obj(r.actions)[name]);
      const { effects, ...rest } = base;
      const given = Object.entries(obj(from.effects)).filter((e): e is [string, number] =>
        stats.includes(e[0]) && e[0] !== '스트레스' && typeof e[1] === 'number' && Number.isFinite(e[1]));
      return [name, { ...numbers(rest, from), effects: from.effects ? Object.fromEntries(given) : { ...effects } }];
    })),
    start: numbers(d.start, r.start),
    startSpread: numbers({ n: d.startSpread }, { n: r.startSpread }).n,
    rules: { ...rules, actionsPerMonth: Math.min(5, Math.max(1, Math.round(rules.actionsPerMonth))) },
    players: { ...numbers(habits, r.players), shares: numbers(shares, obj(r.players).shares) },
    castle: {
      visits: Math.min(5, Math.max(0, Math.round(numbers({ n: d.castle.visits }, { n: castle.visits }).n))),
      people: Object.fromEntries(Object.entries(d.castle.people).map(([name, base]) => {
        const p = numbers(base, obj(castle.people)[name]);
        return [name, { ...p, per: Math.max(1, p.per) }];
      })),
      jester: numbers(d.castle.jester, castle.jester),
      prince: numbers(d.castle.prince, castle.prince),
    },
    world: numbers(d.world, r.world),
  };
}
