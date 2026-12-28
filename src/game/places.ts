// 대화, 성, 마을에서 고를 수 있는 것과 그 대답. 성의 인물은 castle.ts의 표를 따른다. 가격은 임시로 정한 값이고, 대사는 새로 썼다.

import { courtiers, jester, prince } from '../castle';
import type { Choice } from './choices';

/** 고르면 대답이 돌아오는 선택지. 대답이 여럿이면 달마다 돌아가며 나온다. */
export type Talk = Choice & { replies: string[] };

export const talks: Talk[] = [
  { id: 'kind', label: '다정하게 말을 건다', icon: '😊', about: '요즘 어떻게 지내는지 묻는다', replies: ['아버지랑 이야기하니까 기분이 좋아요.', '오늘 있었던 일, 다 들려드릴게요!', '저 요즘 조금 자란 것 같지 않아요?'] },
  { id: 'strict', label: '엄하게 타이른다', icon: '😠', about: '고쳤으면 하는 점을 말한다', replies: ['네… 앞으로 조심할게요.', '알겠어요. 다시 해 볼게요.', '저도 노력하고 있단 말이에요.'] },
  { id: 'allowance', label: '용돈을 준다', icon: '🪙', about: '갖고 싶은 것을 사라고 한다', replies: ['와, 고맙습니다! 아껴 쓸게요.', '정말요? 뭘 살지 벌써 고민돼요.', '이번엔 저금할래요.'] },
];

export type Person = Choice & { greeting: string; story: string };
const person = (id: string, label: string, icon: string, about: string, greeting: string, story: string): Person => ({ id, label, icon, about, greeting, story });
export const people: Person[] = [
  person('guard', '문지기', '💂', '성문을 지킨다', '오, 어서 오렴. 발밑을 조심하고.', '이 문을 지킨 지도 스무 해란다. 별별 사람을 다 봤지.'),
  person('knight', '근위기사', '🛡️', '성 안을 순찰한다', '예의가 바르군. 좋은 하루 보내게.', '검보다 먼저 익혀야 할 것은 물러설 때를 아는 눈이지.'),
  person('general', '장군', '🎖️', '왕국의 군대를 이끈다', '음, 인사는 씩씩하게 하는 거다!', '전투는 싸우기 전에 반쯤 끝나 있는 법이다. 준비가 전부지.'),
  person('minister', '장관', '📜', '나라 살림을 맡는다', '바쁘지만 인사 정도는 받아 주마.', '숫자는 거짓말을 하지 않아. 사람이 숫자로 거짓말을 할 뿐이지.'),
  person('bishop', '주교', '🕯️', '왕국의 교회를 이끈다', '평안이 함께하기를.', '작은 친절을 매일 베푸는 것이 큰 기도 한 번보다 어렵단다.'),
  person('consort', '귀비', '🪭', '왕궁의 살림과 잔치를 돌본다', '어머, 또박또박 말도 잘하는구나.', '맛있는 상을 차리려면 먹을 사람부터 떠올려야 한단다.'),
  person('queen', '왕비', '👑', '정원에서 시간을 보낸다', '고운 인사로구나. 가까이 오렴.', '이 장미는 내가 직접 가꾼 거란다. 서두르면 꽃이 피지 않아.'),
  person('king', '국왕', '🦁', '왕국을 다스린다', '그대가 용사의 딸이로군. 반갑네.', '그대 아버지가 이 나라를 구한 날을 아직도 기억하네.'),
  person('jester', '어릿광대', '🃏', '사람들을 웃긴다', '안녕, 안녕! 물구나무서서 인사해도 될까?', '웃기는 건 쉬워. 웃을 때를 고르는 게 어렵지!'),
  person('officer', '청년무관', '🤺', '새해 첫 달 끝 무렵에만 보인다', '아, 안녕. 여기서 또래를 만날 줄은 몰랐네.', '성 밖 이야기를 들려줄래? 나는 나갈 일이 별로 없거든.'),
];
const known = [...courtiers.map((c) => c.name), jester.name, prince.name];
if (known.join() !== people.map((p) => p.label).join()) throw new Error('성의 인물이 왕궁 표와 다름');
export const topics: (Choice & { id: 'greeting' | 'story' })[] = [
  { id: 'greeting', label: '공손히 인사한다', icon: '🙇', about: '얼굴을 익힌다' },
  { id: 'story', label: '이야기를 청한다', icon: '👂', about: '평소 생각을 들어 본다' },
];

export const wearSlots = ['무기', '갑옷', '옷', '장식'] as const;
export type WearSlot = (typeof wearSlots)[number];
export type Item = Choice & { slot: WearSlot; price: number };
/** 댄스파티에 입고 갈 수 있는 옷 */
export const dresses = ['silk', 'ball'];
const item = (slot: WearSlot, id: string, label: string, icon: string, price: number, about: string): Item => ({ id, label, icon, about, slot, price });
/** 처음부터 입고 있는 옷 */
export const FIRST_CLOTHES = 'everyday';
export const items: Item[] = [
  item('무기', 'dagger', '단검', '🗡️', 80, '가볍고 다루기 쉽다'),
  item('무기', 'sword', '장검', '⚔️', 300, '묵직하고 날이 길다'),
  item('무기', 'staff', '나무 지팡이', '🪄', 200, '마력을 모으기 좋다'),
  item('갑옷', 'leather', '가죽 갑옷', '🦺', 150, '움직이기 편하다'),
  item('갑옷', 'chain', '사슬 갑옷', '⛓️', 400, '촘촘한 쇠고리로 엮었다'),
  item('옷', FIRST_CLOTHES, '평상복', '👕', 40, '늘 입는 편한 옷'),
  item('옷', 'summer', '여름옷', '👒', 90, '얇고 시원하다'),
  item('옷', 'winter', '겨울옷', '🧥', 120, '두툼하고 따뜻하다'),
  item('옷', 'silk', '비단 드레스', '👗', 450, '은은하게 빛나는 나들이옷'),
  item('옷', 'ball', '무도회 드레스', '✨', 800, '춤출 때 치맛자락이 곱게 퍼진다'),
  item('장식', 'ribbon', '머리 리본', '🎀', 30, '단정하게 묶는 붉은 리본'),
  item('장식', 'necklace', '은 목걸이', '📿', 180, '작은 별 모양이 달렸다'),
];
export const itemOf = (id: string): Item => items.find((i) => i.id === id)!;

export type Service = Talk & { price: number };
export type Shop = Choice & { sells?: WearSlot[]; services?: Service[] };
export const shops: Shop[] = [
  { id: 'armory', label: '무기점', icon: '⚒️', about: '무기와 갑옷을 판다', sells: ['무기', '갑옷'] },
  { id: 'tailor', label: '옷가게', icon: '🧵', about: '치수에 맞춰 옷을 지어 준다', sells: ['옷'] },
  { id: 'general-store', label: '잡화점', icon: '🏺', about: '몸에 다는 장식을 판다', sells: ['장식'] },
  {
    id: 'restaurant', label: '식당', icon: '🍽️', about: '함께 외식을 한다',
    services: [
      { id: 'soup', label: '따뜻한 수프', icon: '🥣', about: '속이 편한 채소 수프', price: 10, replies: ['몸이 따뜻해졌어요.'] },
      { id: 'roast', label: '고기구이', icon: '🍗', about: '큼직하게 구운 고기', price: 40, replies: ['배불러요! 정말 맛있었어요.'] },
      { id: 'cake', label: '딸기 케이크', icon: '🍰', about: '생일에 어울리는 단맛', price: 30, replies: ['한 입만 더… 아니, 두 입만요!'] },
    ],
  },
  {
    id: 'chapel', label: '교회', icon: '⛪', about: '조용히 마음을 가다듬는다',
    services: [
      { id: 'pray', label: '기도한다', icon: '🙏', about: '잠시 눈을 감는다', price: 0, replies: ['마음이 차분해졌어요.'] },
      { id: 'donate', label: '기부한다', icon: '💝', about: '어려운 이웃을 돕는다', price: 50, replies: ['누군가에게 도움이 되면 좋겠어요.'] },
    ],
  },
  {
    id: 'clinic', label: '병원', icon: '🩺', about: '몸 상태를 살핀다',
    services: [
      { id: 'checkup', label: '진찰을 받는다', icon: '📋', about: '아픈 곳이 없는지 본다', price: 30, replies: ['의사 선생님이 푹 자는 게 최고래요.'] },
      { id: 'medicine', label: '약을 짓는다', icon: '💊', about: '기운을 돋우는 약', price: 80, replies: ['으, 써요… 그래도 다 먹었어요.'] },
    ],
  },
];

for (const [name, list] of Object.entries({ talks, people, shops, items })) {
  if (new Set(list.map((x) => x.id)).size !== list.length) throw new Error(`겹치는 id: ${name}`);
}
