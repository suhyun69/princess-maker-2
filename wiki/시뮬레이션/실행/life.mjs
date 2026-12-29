// 별자리, 일당과 교육 단계, 달마다의 생활. 밸런싱 스튜디오, 게임, 위키의 시뮬레이션이 함께 쓴다.
// 값은 '생활' 폴더, '근무 일당과 조건', '교육 단계' 문서를 따른다. 자료에 없어 정한 값은 '규칙/생활 계산' 문서에 적었다.

const BASICS = ['체력', '근력', '지능', '기품', '매력', '도덕성', '신앙심', '감수성'];
const SKILLS = ['전투기술', '공격력', '마법기술', '마력', '항마력', '예의범절', '예술', '화술', '요리', '청소세탁', '성품'];
const sign = (name, from, guardian, basics, skills) => ({
  name, from, guardian,
  start: Object.fromEntries([...BASICS.map((s, i) => [s, basics[i]]), ...SKILLS.map((s, i) => [s, skills[i]])]),
});
/** 시작하는 [달, 날]의 순서로 적는다. */
export const ZODIACS = [
  sign('물병자리', [1, 20], '감수성', [17, 18, 42, 12, 10, 13, 8, 28], [15, 2, 15, 12, 23, 11, 22, 22, 15, 23, 6]),
  sign('물고기자리', [2, 19], '지능', [16, 15, 15, 32, 31, 27, 30, 45], [10, 2, 18, 20, 18, 24, 20, 15, 16, 14, 18]),
  sign('양자리', [3, 21], '도덕성', [45, 45, 13, 10, 7, 14, 21, 6], [38, 5, 8, 14, 10, 10, 15, 10, 18, 18, 4]),
  sign('황소자리', [4, 20], '매력', [33, 28, 23, 25, 24, 32, 20, 19], [10, 3, 17, 18, 25, 21, 20, 8, 19, 16, 23]),
  sign('쌍둥이자리', [5, 21], '지능', [19, 18, 36, 14, 14, 7, 10, 35], [14, 2, 18, 19, 15, 10, 25, 30, 8, 10, 11]),
  sign('게자리', [6, 22], '감수성', [18, 18, 25, 29, 33, 25, 30, 33], [15, 2, 24, 28, 23, 17, 20, 20, 17, 20, 17]),
  sign('사자자리', [7, 23], '기품', [50, 50, 7, 42, 18, 23, 10, 9], [32, 5, 2, 6, 8, 15, 8, 15, 7, 9, 2]),
  sign('처녀자리', [8, 23], '지능', [14, 5, 28, 45, 30, 32, 35, 31], [7, 1, 15, 18, 32, 25, 18, 15, 29, 30, 30]),
  sign('천칭자리', [9, 23], '매력', [25, 22, 30, 24, 20, 20, 21, 26], [14, 2, 13, 14, 15, 18, 18, 28, 16, 15, 15]),
  sign('전갈자리', [10, 24], '감수성', [28, 20, 22, 9, 42, 10, 27, 39], [10, 2, 30, 30, 20, 14, 21, 4, 12, 11, 8]),
  sign('사수자리', [11, 23], '신앙심', [38, 35, 24, 23, 11, 10, 12, 20], [19, 4, 19, 12, 12, 8, 16, 13, 21, 13, 10]),
  sign('염소자리', [12, 22], '기품', [25, 20, 17, 15, 10, 38, 20, 13], [15, 2, 15, 8, 5, 20, 10, 11, 19, 22, 28]),
];
export const zodiacOf = (month, day) => ZODIACS.findLast(({ from: [m, d] }) => month > m || (month === m && day >= d)) ?? ZODIACS.at(-1);

/** 일정 한 칸의 날 수. 날마다 성공과 실패를 가린다. */
export const DAYS = 10;
/** 하루도 실패하지 않은 칸의 일당 */
export const FULL_BONUS = 1.5;
/** 성공한 날이 이만큼 쌓일 때마다 일당이 한 단계 오른다. */
const WAGE_AT = [10, 30, 60, 90];
export const WAGES = {
  '탁아소 근무': [4, 5, 6, 8, 9], '여관 근무': [8, 9, 11, 13, 16], '농장 근무': [10, 12, 15, 18, 21], '교회 근무': [1, 2, 3, 4, 5],
  '식당 근무': [8, 9, 11, 13, 16], '벌목 근무': [12, 14, 17, 20, 24], '미용실 근무': [20, 24, 28, 34, 41], '건축 근무': [18, 21, 25, 31, 37],
  '사냥 근무': [8, 9, 11, 13, 16], '묘지 근무': [8, 9, 11, 13, 16], '가정교사 근무': [20, 24, 28, 34, 41], '주점 근무': [12, 14, 17, 20, 24],
  '어둠의 주점 근무': [45, 54, 64, 77, 95], '밤의 전당 근무': [35, 42, 50, 60, 70],
};
/** 받은 횟수가 이만큼이면 다음 단계다: 초급 6회까지, 중급 11회까지, 상급 16회까지, 그 뒤는 고급 */
const STUDY_AT = [6, 11, 16];
export const STUDY_NAMES = ['초급', '중급', '상급', '고급'];
const flat = [0.5, 0.5, 0.5, 0.5];
/** 단계마다 하루 수업료와 하루에 달라지는 양의 가운데 값 */
export const STUDIES = {
  '자연과학 교육': { fee: [30, 40, 50, 60], 지능: [2.5, 4, 5.5, 8], 신앙심: [0, 0.5, 1, 2], 항마력: [0, 0.5, 0.5, 0.5] },
  '신학 교육': { fee: [40, 60, 80, 90], 지능: [1, 1, 1.5, 2], 신앙심: [1.5, 2, 2.5, 3], 항마력: flat },
  '전략 교육': { fee: [50, 70, 90, 110], 지능: [1.5, 2.5, 3.5, 4.5], 감수성: flat, 전투기술: flat },
  '검술 교육': { fee: [40, 70, 130, 190], 전투기술: flat, 공격력: [1, 1.5, 2, 2.5] },
  '격투술 교육': { fee: [30, 40, 50, 60], 전투기술: [1, 1, 1.5, 2], 방어력: [0, 0.5, 0.5, 0.5] },
  '마법 교육': { fee: [60, 70, 80, 90], 마법기술: [1, 1.5, 2, 3], 마력: [1, 1.5, 2, 2.5] },
  '시문학 교육': { fee: [40, 60, 80, 100], 지능: [0.5, 1, 1.5, 2], 기품: flat, 감수성: [1, 1.5, 2.5, 3.5], 예술: [1, 1.5, 2, 2.5] },
  '예법 교육': { fee: [40, 50, 60, 70], 기품: [1, 1.5, 2, 2.5], 예의범절: [1, 1.5, 2, 2.5] },
  '무용 교육': { fee: [50, 70, 90, 110], 체력: [1, 1, 1, 1], 매력: [0.5, 0.5, 1, 1.5], 예술: [0.5, 1, 1.5, 2.5] },
  '미술 교육': { fee: [40, 50, 60, 80], 감수성: flat, 예술: [1, 1.5, 2, 2.5] },
};
const stepOf = (n, marks) => { let i = 0; while (i < marks.length && n >= marks[i]) i++; return i; };
export const wageStep = (days) => stepOf(days, WAGE_AT);
export const studyStep = (times) => stepOf(times, STUDY_AT);
/** 첫 단계의 몇 배를 받거나 내는지 */
export const payRates = (name) => { const list = WAGES[name] ?? STUDIES[name]?.fee; return list?.map((n) => n / list[0]); };
/** 단계마다 배우는 양의 비율. 네 단계의 평균이 1이다. */
export const gainRates = (name, stat) => {
  const list = STUDIES[name]?.[stat];
  return list && list.map((n) => (n * list.length) / list.reduce((a, b) => a + b, 0));
};

/** 식단. 원작의 네 가지 가운데 게임에 두기로 한 세 가지다. gain은 한 달 체중 변화의 범위: 16세 미만, 16세 이상 */
export const DIETS = {
  normal: { gold: 30, health: 0, gain: [[0.19, 0.22], [0.05, 0.08]] },
  hearty: { gold: 80, health: 10, gain: [[0.28, 0.35], [0.16, 0.2]] },
  light: { gold: 5, health: -20, gain: [[-0.6, 0], [-1, -0.5]] },
};
/** 휴식의 종류. 돈과 스트레스, 관계는 하루의 양이고 once는 한 칸에 한 번이다. when: 고를 수 있는 상태 */
export const RESTS = {
  free: { name: '자유행동', when: 'well', gold: 0, stress: -5, father: -1, weight: 0.01 },
  pocket: { name: '용돈 주고 쉬기', when: 'well', gold: 10, stress: -10, father: -1, weight: 0.01 },
  mountain: { name: '산 바캉스', when: 'well', gold: 10, once: 3 },
  sea: { name: '바다 바캉스', when: 'well', gold: 10, once: 3 },
  spa: { name: '요양', when: 'sick', gold: 20, stress: -11 },
  nurse: { name: '간호', when: 'sick', gold: 0, stress: -2, cube: 1 },
  watch: { name: '감시', when: 'bad', gold: 0, stress: 0, watch: true },
};
/** 계절(봄, 여름, 가을, 겨울)마다 바캉스에서 하루에 달라지는 양 */
const TRAVELS = {
  mountain: [{ stress: -3, sense: 1 }, { stress: -3, sense: 1 }, { stress: -6, sense: 2, weight: 0.1 }, { stress: -3, sense: 1 }],
  sea: [{ stress: -3 }, { stress: -6, weight: -0.1 }, { stress: -3 }, { stress: -2 }],
};
/** 근무 한 칸에 달라지는 아버지와의 관계 */
const HOME = { 집안일: 5, '어둠의 주점 근무': -10 };
/** 비행지수가 높아도 받아 주는 곳 */
const OPEN_DOORS = new Set(['집안일', '교회 근무', '사냥 근무', '어둠의 주점 근무']);

/** 수확제가 열리는 10월을 뺀 한 해 11개월에서 날마다의 순번(1~11). 태어난 달이 1이다. 10월에 태어나면 11월이 1이다. */
export function calendarOf(birth) {
  const order = Array.from({ length: 12 }, (_, i) => ((birth - 1 + i) % 12) + 1).filter((m) => m !== 10);
  const place = (month) => (order.indexOf(month) + 1) % 11;
  return { order, birthday: 1, summer: place(8), winter: place(2), newYear: place(1), father: place(3), harvest: place(9) };
}
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** set: 생활의 수치, change·refresh: world.mjs가 능력치를 바꾸는 함수, FIELDS: 평가의 수 */
export function createLife({ at, REP, set, change, refresh }) {
  const { 스트레스: STRESS, 체력: HEALTH, 도덕성: MORALITY, 신앙심: FAITH, 감수성: SENSE, 매력: CHARM, 업보: KARMA } = at;
  const eight = BASICS.map((s) => at[s]);
  /** 감수성이 n만큼 오르면 기본 능력치 가운데 가장 높아지는지. 그러면 가출한다. */
  const restless = ({ v }, n) => eight.every((i) => v[SENSE] + n >= v[i] || i === SENSE);
  const sickness = ({ v }) => v[STRESS] - v[HEALTH];
  const malice = ({ v }) => v[STRESS] - Math.max(v[MORALITY], v[FAITH]);
  const sick = (p) => sickness(p) >= set.sickFrom;
  const bad = (p) => malice(p) >= set.badFrom;
  const barred = (p, job) => malice(p) >= set.barFrom && !OPEN_DOORS.has(job);
  const limitOf = (p) => p.height * 0.95 - 87 - p.age;
  const fat = (p) => p.weight > limitOf(p);
  const father = (p, n) => { p.father = clamp(p.father + n, 0, 100); };
  const month = (p) => p.cal.order[(p.month - 1) % 11];
  const season = (p) => (month(p) === 12 ? 3 : month(p) < 3 ? 3 : Math.floor(month(p) / 3) - 1);
  const pay = (p, n) => { p.gold = Math.max(0, p.gold - n); };

  const init = (p) => {
    const tall = p.rand();
    // 키와 몸무게는 문서의 범위 안에서 함께 정한다.
    Object.assign(p, { height: 136 + tall * 16, weight: 29.2 + tall * 15.2, father: 50, cube: 0, diet: 'normal', allowance: false, watched: false, away: false });
  };
  /** 달의 첫날. 지난달까지의 값으로 판정한다. */
  const open = (p) => {
    p.away = false;
    if (p.month > 1) p.height += p.age < 16 ? 0.15 : 0.05;
    if (fat(p)) { change(p, [[CHARM, -2]]); p.note?.('비만'); }
    const evil = malice(p);
    if (evil >= set.badFrom && !p.watched && p.rand() * 100 < evil && p.gold > 0) { pay(p, set.spree); p.note?.('충동구매'); }
    p.watched = false;
    const { v } = p;
    const lonely = restless(p, 0) ? set.runSense : evil >= 60 ? set.runBad : 0;
    const field = (rate) => { for (let f = REP; f < v.length; f++) p.minus[f - REP] += v[f] * rate; };
    if (evil >= 100 && sickness(p) < set.sickFrom) { field(0.9); change(p, [[STRESS, -v[STRESS]]]); p.note?.('체포'); }
    else if (p.month > 1 && lonely && p.rand() * 100 < lonely) { field(0.1); p.away = true; p.note?.('가출'); }
    refresh(p);
  };
  /** 달이 끝날 때의 식단과 체중 */
  const close = (p) => {
    if (p.v[HEALTH] < 15) p.diet = 'hearty';
    const d = DIETS[p.diet];
    pay(p, d.gold);
    const [lo, hi] = d.gain[p.age < 16 ? 0 : 1];
    p.weight += lo + p.rand() * (hi - lo);
    if (d.health) { change(p, [[HEALTH, d.health]]); refresh(p); }
  };

  // ── 쉬기 ──
  const stateOf = ({ sick, bad }) => (sick ? 'sick' : bad ? 'bad' : 'well');
  /** 한 칸 쉬면 달라지는 것. relief는 휴식의 스트레스 배율 */
  const restOf = (p, kind, relief) => {
    const r = { ...RESTS[kind], ...(TRAVELS[kind]?.[season(p)] ?? {}) };
    return { gold: -r.gold * DAYS, stress: (r.stress ?? 0) * DAYS * relief, sense: (r.sense ?? 0) * DAYS, father: (r.father ?? 0) * DAYS + (r.once ?? 0), cube: (r.cube ?? 0) * DAYS, weight: (r.weight ?? 0) * DAYS, watch: !!r.watch };
  };
  const rest = (p, kind, relief) => {
    const r = restOf(p, kind, relief);
    pay(p, -r.gold);
    change(p, [[STRESS, r.stress], [SENSE, r.sense]]);
    father(p, r.father);
    p.cube += r.cube;
    p.weight += r.weight;
    if (r.watch) { p.watched = true; p.cube += 5; father(p, -20); }
    refresh(p);
  };
  /** 지금 가장 나은 휴식. 스트레스가 많이 남지 않으면서 돈과 능력치의 손해가 적은 것 */
  const bestRest = (p, value, condition, relief) => {
    const now = stateOf(condition);
    let [pick, most] = ['nurse', -Infinity];
    for (const kind in RESTS) {
      if (RESTS[kind].when !== now) continue;
      const r = restOf(p, kind, relief);
      if (p.gold < -r.gold) continue;
      const n = Math.min(p.v[STRESS], -r.stress) / 25 + (p.gold < set.rich ? r.gold / 300 : 0) + (r.sense ? value([[SENSE, r.sense]]) : 0);
      if (n > most) [pick, most] = [kind, n];
    }
    return pick;
  };

  // ── 일정을 쓰지 않는 일 ──
  const allowanceOf = (p) => 10 + (p.age - 9) * 10;
  const TALKS = {
    kind: (p) => father(p, sick(p) ? 5 : bad(p) ? 3 : 1),
    allowance: (p) => {
      pay(p, allowanceOf(p));
      p.allowance = true;
      if (!sick(p) && !bad(p)) change(p, [[STRESS, -set.pocket]]);
    },
    strict: (p) => {
      if (sick(p)) { change(p, [[STRESS, 5]]); father(p, -5); }
      else if (bad(p)) { change(p, [[STRESS, -Math.max(1, p.father)]]); father(p, 5); }
      else father(p, -2);
    },
  };
  const talk = (p, kind) => { TALKS[kind](p); refresh(p); };
  const CHURCH = 100;
  const MEAL = 200;
  const hospital = (p) => Math.ceil(Math.max(0, sickness(p))) * 2;
  const FACILITIES = {
    clinic: { gold: hospital, open: (p) => sickness(p) > 0, go: (p) => change(p, [[STRESS, -Math.max(0, sickness(p)) - 1]]) },
    restaurant: { gold: () => MEAL, open: () => true, go: (p) => { change(p, [[HEALTH, 15]]); p.weight += 1.2; } },
    chapel: { gold: () => CHURCH, open: () => true, go: (p) => change(p, [[KARMA, -10]]) },
  };
  const facility = (p, name) => { const f = FACILITIES[name]; const cost = f.gold(p); f.go(p); pay(p, cost); refresh(p); };
  /** 계산 속의 플레이어가 한 달을 챙기는 방법. care는 이달에 챙길 확률(%) */
  const routine = (p, value, care) => {
    if (p.rand() * 100 >= care) return;
    if (sick(p) && p.gold >= hospital(p)) facility(p, 'clinic');
    const tired = p.v[STRESS] >= set.pocket && p.gold >= allowanceOf(p) + 100;
    talk(p, sick(p) ? 'kind' : bad(p) ? 'strict' : tired ? 'allowance' : 'kind');
    if (p.v[HEALTH] < 25 && p.gold >= MEAL + 300) facility(p, 'restaurant');
    for (let n = 0; n < 3 && p.gold >= CHURCH + 500 && p.v[KARMA] > 0 && value([[KARMA, -10]]) > 1e-9; n++) facility(p, 'chapel');
    const slim = p.weight > limitOf(p) - 0.5 && (value([[CHARM, 5]]) > 1e-9 || p.v[HEALTH] >= set.healthy + 40);
    // 감수성이 가장 높아지려 하면 든든하게 먹여 체력으로 앞지른다.
    p.diet = p.v[HEALTH] < set.healthy || restless(p, 15) ? (p.gold >= 180 ? 'hearty' : 'normal') : slim ? 'light' : 'normal';
  };
  return {
    init, open, close, rest, restOf, bestRest, talk, facility, routine, restless, fat, barred, malice, sickness, father, allowanceOf, stateOf,
    home: (p, name) => { if (HOME[name]) father(p, HOME[name]); },
    costOfFacility: (p, name) => FACILITIES[name].gold(p), canUse: (p, name) => FACILITIES[name].open(p),
  };
}
