// 플레이어가 고를 수 있는 것들. 효과는 여기 적지 않고 effects.ts에서 나중에 붙인다.
// 일정의 id는 actions.ts의 행동 이름과 같아서 밸런싱 스튜디오의 수치를 그대로 연결할 수 있다.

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

export const scheduleGroups: { key: string; title: string; about: string; choices: Choice[] }[] = [
  {
    key: 'lesson', title: '교육', about: '수업료를 내고 배웁니다.',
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
    // 주인공이 미성년자이므로 '어둠의 주점'과 '밤의 전당'은 넣지 않는다.
    key: 'job', title: '아르바이트', about: '일하고 급여를 받습니다.',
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
    ],
  },
  {
    key: 'free', title: '휴식·모험', about: '쉬거나 집을 떠납니다.',
    choices: [
      { id: '휴식·바캉스', label: '휴식', icon: '🛋️', about: '하고 싶은 것을 하며 푹 쉰다' },
      { id: ADVENTURE, label: '무사수행', icon: '🗺️', about: '열흘 동안 모험을 떠난다' },
    ],
  },
];

const byId = new Map(scheduleGroups.flatMap((g) => g.choices.map((c) => [c.id, c] as const)));
const known = new Set(actions.map((a) => a.name));
// 무사수행은 스튜디오가 아직 다루지 않는다.
for (const c of byId.values()) if (c.id !== ADVENTURE && !known.has(c.id)) throw new Error(`스튜디오에 없는 일정: ${c.id}`);

export const scheduleChoice = (id: string): Choice => byId.get(id)!;
export const canSchedule = (id: unknown): id is string => typeof id === 'string' && byId.has(id);

export const diets = [
  { id: 'normal', label: '보통으로 먹인다', icon: '🍚', about: '평소처럼 골고루 먹는다' },
  { id: 'hearty', label: '든든하게 먹인다', icon: '🍖', about: '양을 늘려 배불리 먹는다' },
  { id: 'light', label: '가볍게 먹인다', icon: '🥗', about: '부담 없이 산뜻하게 먹는다' },
] as const satisfies Choice[];
export type DietId = (typeof diets)[number]['id'];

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
