// 플레이어가 고를 수 있는 것들. 효과와 조건은 여기 적지 않고 state.ts가 계산에서 가져온다.
// 교육과 아르바이트의 id는 actions.ts의 행동 이름과 같아서 밸런싱 스튜디오의 수치를 그대로 연결할 수 있다.

import { DIETS, RESTS } from '../../wiki/시뮬레이션/실행/life.mjs';
import { actions } from '../actions';
import { ADVENTURE } from './events';

export type Choice = {
  id: string;
  label: string;
  icon: string;
  about: string;
  /** 카드 오른쪽에 덧붙이는 말(가격 등) */
  note?: string;
  /** 지금 고를 수 없는 이유 */
  locked?: string;
};

const lesson = (name: string, icon: string, about: string): Choice => ({ id: `${name} 교육`, label: name, icon, about });
const job = (name: string, icon: string, about: string): Choice => ({ id: `${name} 근무`, label: name, icon, about });

/** 휴식의 종류를 일정의 id로 쓴다. */
const REST_ID = '휴식:';
const rest = (kind: string, icon: string, about: string): Choice => ({ id: REST_ID + kind, label: RESTS[kind].name, icon, about });
export const restKind = (id: string): string | undefined => (id.startsWith(REST_ID) ? id.slice(REST_ID.length) : undefined);
export const restId = (kind: string) => REST_ID + kind;

export const scheduleGroups: { key: string; title: string; about: string; choices: Choice[] }[] = [
  {
    key: 'lesson', title: '교육', about: '수업료를 내고 배웁니다. 성공한 날만큼 배우고, 6번·11번·16번 배우면 단계가 오릅니다.',
    choices: [
      lesson('검술', '⚔️', '검을 다루는 법을 배운다'),
      lesson('격투술', '🥊', '맨몸으로 싸우고 막는 법을 배운다'),
      lesson('전략', '♟️', '병법과 판단력을 익힌다'),
      lesson('마법', '🔮', '마력을 다루는 법을 배운다'),
      lesson('신학', '📿', '신의 가르침을 공부한다'),
      lesson('자연과학', '🔭', '세상의 이치를 탐구한다'),
      lesson('시문학', '🪶', '시를 읽고 글을 쓴다'),
      lesson('예법', '🫖', '바른 몸가짐과 예절을 익힌다'),
      lesson('미술', '🎨', '그림을 그리고 보는 눈을 기른다'),
      lesson('무용', '🩰', '음악에 맞춰 춤을 배운다'),
    ],
  },
  {
    key: 'job', title: '아르바이트', about: '성공한 날만 일당을 받습니다. 열흘을 모두 성공하면 절반을 더 받고, 오래 일하면 일당이 오릅니다.',
    choices: [
      { id: '집안일', label: '집안일', icon: '🧹', about: '급여는 없지만 집안을 돌본다' },
      job('농장', '🌾', '밭을 갈고 작물을 거둔다'),
      job('벌목', '🪓', '숲에서 나무를 벤다'),
      job('탁아소', '🧸', '어린아이들을 돌본다'),
      job('교회', '⛪', '예배 준비와 봉사를 돕는다'),
      job('여관', '🛏️', '방을 치우고 빨래를 한다'),
      job('식당', '🍲', '주방에서 요리를 돕는다'),
      job('미용실', '✂️', '손님의 머리 손질을 돕는다'),
      job('건축', '🧱', '벽돌을 나르고 벽을 바른다'),
      job('사냥', '🏹', '사냥꾼을 따라 숲에 들어간다'),
      job('묘지', '🪦', '밤의 묘지를 지킨다'),
      job('가정교사', '📚', '아이들에게 공부를 가르친다'),
      job('주점', '🍽️', '음식을 나르고 손님을 맞는다'),
      job('어둠의 주점', '🌙', '밤늦게까지 여는 주점에서 음식을 나른다'),
      job('밤의 전당', '🎭', '밤 공연의 무대에 오른다'),
    ],
  },
  {
    key: 'free', title: '휴식·모험', about: '쉬거나 집을 떠납니다. 아플 때와 비뚤어졌을 때는 쉬는 방법이 다릅니다.',
    choices: [
      rest('free', '🛋️', '하고 싶은 것을 하며 쉰다. 아버지와는 조금 멀어진다'),
      rest('pocket', '🪙', '돈을 주고 놀다 오게 한다. 더 많이 풀린다'),
      rest('mountain', '⛰️', '아버지와 산에 간다. 감수성이 오르고 가을에 가장 좋다'),
      rest('sea', '🏖️', '아버지와 바다에 간다. 여름에 가장 좋다'),
      rest('spa', '♨️', '온천에서 병을 다스린다'),
      rest('nurse', '🛏️', '집에서 큐브가 돌본다'),
      rest('watch', '👀', '큐브가 곁에서 지켜본다. 아버지와 많이 멀어진다'),
      { id: ADVENTURE, label: '무사수행', icon: '🗺️', about: '열흘 동안 모험을 떠난다' },
    ],
  },
];

const byId = new Map(scheduleGroups.flatMap((g) => g.choices.map((c) => [c.id, c] as const)));
const known = new Set(actions.map((a) => a.name));
for (const c of byId.values()) if (c.id !== ADVENTURE && !restKind(c.id) && !known.has(c.id)) throw new Error(`스튜디오에 없는 일정: ${c.id}`);

export const scheduleChoice = (id: string): Choice => byId.get(id)!;
export const canSchedule = (id: unknown): id is string => typeof id === 'string' && byId.has(id);

const diet = (id: string, label: string, icon: string, about: string): Choice => {
  const { gold, health } = DIETS[id];
  return { id, label, icon, about: health ? `${about}. 체력 ${health > 0 ? '+' : '−'}${Math.abs(health)}` : about, note: `한 달 ${gold}G` };
};
export const diets: Choice[] = [
  diet('normal', '보통으로 먹인다', '🍚', '평소처럼 골고루 먹는다'),
  diet('hearty', '든든하게 먹인다', '🍖', '양을 늘려 배불리 먹는다. 몸무게가 더 빨리 는다'),
  diet('light', '가볍게 먹인다', '🥗', '양을 줄여 몸무게를 뺀다'),
];

export type MenuId = 'schedule' | 'status' | 'health' | 'talk' | 'castle' | 'town' | 'items';
export const menu: (Choice & { id: MenuId })[] = [
  { id: 'schedule', label: '일정', icon: '📅', about: '이번 달에 할 일을 정한다' },
  { id: 'status', label: '상태', icon: '📖', about: '능력치와 신체 정보를 본다' },
  { id: 'health', label: '건강관리', icon: '🍎', about: '식단을 정한다' },
  { id: 'talk', label: '대화', icon: '💬', about: '딸과 이야기를 나눈다' },
  { id: 'castle', label: '성', icon: '🏰', about: '왕궁 사람들을 만난다' },
  { id: 'town', label: '마을', icon: '🏘️', about: '가게를 둘러본다' },
  { id: 'items', label: '소지품', icon: '🎒', about: '가진 물건과 옷을 살핀다' },
];
