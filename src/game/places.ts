// 대화, 성, 마을에서 고를 수 있는 것과 그 대답. 성의 인물은 castle.ts, 물건은 위키의 표를 따르고, 대사는 새로 썼다.

import { ITEMS, SEASON_PRICE } from '../../wiki/시뮬레이션/실행/world.mjs';
import { courtiers, jester, prince } from '../castle';
import type { Choice } from './choices';

/** 고르면 대답이 돌아오는 선택지. 대답이 여럿이면 달마다 돌아가며 나온다. */
export type Talk = Choice & { replies: string[] };

export const talks: Talk[] = [
  { id: 'kind', label: '다정하게 말을 건다', icon: '😊', about: '요즘 어떻게 지내는지 묻는다. 아버지와 가까워진다', replies: ['아버지랑 이야기하니까 기분이 좋아요.', '오늘 있었던 일, 다 들려드릴게요!', '저 요즘 조금 자란 것 같지 않아요?'] },
  { id: 'strict', label: '엄하게 타이른다', icon: '😠', about: '비뚤어졌을 때는 마음을 다잡지만, 평소에는 멀어지고 아플 때는 상처가 된다', replies: ['네… 앞으로 조심할게요.', '알겠어요. 다시 해 볼게요.', '저도 노력하고 있단 말이에요.'] },
  { id: 'allowance', label: '용돈을 준다', icon: '🪙', about: '갖고 싶은 것을 사라고 한다. 건강할 때는 스트레스가 풀린다', replies: ['와, 고맙습니다! 아껴 쓸게요.', '정말요? 뭘 살지 벌써 고민돼요.', '이번엔 저금할래요.'] },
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
  person('officer', '청년무관', '🤺', '1월에만 보인다', '아, 안녕. 여기서 또래를 만날 줄은 몰랐네.', '성 밖 이야기를 들려줄래? 나는 나갈 일이 별로 없거든.'),
];
const known = [...courtiers.map((c) => c.name), jester.name, prince.name];
if (known.join() !== people.map((p) => p.label).join()) throw new Error('성의 인물이 왕궁 표와 다름');
export const topics: (Choice & { id: 'greeting' | 'story' })[] = [
  { id: 'greeting', label: '공손히 인사한다', icon: '🙇', about: '얼굴을 익힌다' },
  { id: 'story', label: '이야기를 청한다', icon: '👂', about: '평소 생각을 들어 본다' },
];

/** 몸에 걸치는 것. 종류마다 하나씩이다. */
export const wearKinds = ['무기', '갑옷', '의상'] as const;
/** 가지고만 있어도 되는 것 */
export const keepKinds = ['소지', '이벤트', '계절'] as const;
export type Kind = (typeof wearKinds)[number] | (typeof keepKinds)[number];
export type Item = Choice & { kind: Kind; price?: number; age?: number; peddler?: boolean; sellable: boolean };

const icons: Record<string, string> = {
  곤봉: '🏏', '구리 검': '🗡️', '철제 단검': '🗡️', '철제 장검': '⚔️', 양손철검: '⚔️', '미스릴 검': '🗡️', 동방도: '🗡️', '은사의 검': '🏅', '발키리의 검': '🪽', '무신의 검': '🔥',
  책: '📕', 인형: '🧸', 시집: '📖', 찻잔: '🫖', '귀부인의 반지': '💍', '명장의 붓': '🖌️', '왕가의 하프': '🪕', '요정의 꿀': '🍯', '칠흑의 비늘': '🖤', '얼음의 조각': '🧊', '은색 모피': '🐺', '드래곤의 이빨': '🦷',
  '아버지의 지팡이': '🪄', '아버지의 소드': '🗡️', '아버지의 드레스': '👗', '정령의 반지': '💍', '유니콘의 뿔피리': '🦄', '악마의 펜던트': '😈', '비너스의 목걸이': '📿', '인어의 눈물': '💧', '고양이의 눈': '🐈', '고대의 우유': '🥛',
};
const kindIcons: Record<string, string> = { 무기: '⚔️', 갑옷: '🛡️', 의상: '👗', 소지: '🎁', 이벤트: '✨' };
const uses: Record<string, string> = {
  '정령의 반지': '서부의 오아시스에 가져간다', '유니콘의 뿔피리': '동부의 숲에서 분다', '악마의 펜던트': '서부의 악마의 동굴에 가져간다',
  '비너스의 목걸이': '기품·매력 +20. 생일마다 기품·매력·감수성이 나이만큼 오른다', '인어의 눈물': '바다로 바캉스를 가면 인어를 만난다', '고양이의 눈': '북부나 서부로 떠나면 고양이 요정을 만난다', '고대의 우유': '마시면 몸무게가 1kg 줄어든다',
};
export const signed = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
const effects = (o: Record<string, number> = {}) => Object.entries(o).map(([k, n]) => `${k} ${signed(n)}`);
/** 능력치에 영향을 주는 물건은 위키의 계산(world.mjs)과 같은 표를 쓴다. 이름이 곧 id다. */
export const items: Item[] = [
  ...Object.entries(ITEMS).map(([id, i]): Item => ({
    id, label: id, icon: icons[id] ?? kindIcons[i.kind], kind: i.kind as Kind, price: i.price, age: i.age, peddler: i.peddler,
    about: uses[id] ?? [...effects(i.give), ...effects(i.rep), ...effects(i.once).map((e) => `얻을 때 ${e}`), ...(i.age ? [`${i.age}세부터`] : [])].join(', '),
    // 얻을 때 한 번 듣는 물건은 되팔고 다시 사면 끝없이 쓸 수 있어 팔지 못한다.
    sellable: !!i.price && !i.once,
  })),
  { id: '하복', label: '하복', icon: '👒', kind: '계절', price: SEASON_PRICE.summer, about: '8월의 폭염에 체력을 잃지 않는다. 한 번 사면 계속 입는다', sellable: false },
  { id: '동복', label: '동복', icon: '🧥', kind: '계절', price: SEASON_PRICE.winter, about: '2월의 한파에 체력을 잃지 않는다. 한 번 사면 계속 입는다', sellable: false },
];
export const itemOf = (id: string): Item => items.find((i) => i.id === id)!;

/** services의 use는 계산(life.mjs)에서 쓰는 시설의 이름이다. 없으면 값을 받지 않고 이야기만 나온다. */
export type Service = Talk & { use?: string };
export type Shop = Choice & { sells?: Kind[]; peddler?: boolean; services?: Service[] };
export const shops: Shop[] = [
  { id: 'armory', label: '무기점', icon: '⚒️', about: '무기와 갑옷을 판다', sells: ['무기', '갑옷'] },
  { id: 'tailor', label: '의상점', icon: '🧵', about: '드레스와 계절 옷을 판다', sells: ['의상', '계절'] },
  { id: 'general-store', label: '잡화점', icon: '🏺', about: '가지고만 있어도 좋은 물건을 판다', sells: ['소지'] },
  { id: 'peddler', label: '행상인', icon: '🐪', about: '이번 달에만 머물며, 하나만 판다', peddler: true },
  {
    id: 'restaurant', label: '식당', icon: '🍽️', about: '함께 외식을 한다. 무엇을 먹어도 체력 +15, 몸무게 +1.2kg',
    services: [
      { id: 'soup', label: '따뜻한 수프', icon: '🥣', about: '속이 편한 채소 수프', use: 'restaurant', replies: ['몸이 따뜻해졌어요.'] },
      { id: 'roast', label: '고기구이', icon: '🍗', about: '큼직하게 구운 고기', use: 'restaurant', replies: ['배불러요! 정말 맛있었어요.'] },
      { id: 'cake', label: '딸기 케이크', icon: '🍰', about: '생일에 어울리는 단맛', use: 'restaurant', replies: ['한 입만 더… 아니, 두 입만요!'] },
    ],
  },
  {
    id: 'chapel', label: '교회', icon: '⛪', about: '조용히 마음을 가다듬는다',
    services: [
      { id: 'pray', label: '기도한다', icon: '🙏', about: '잠시 눈을 감는다', replies: ['마음이 차분해졌어요.'] },
      { id: 'donate', label: '기부한다', icon: '💝', about: '어려운 이웃을 돕는다. 업보 −10', use: 'chapel', replies: ['누군가에게 도움이 되면 좋겠어요.'] },
    ],
  },
  {
    id: 'clinic', label: '병원', icon: '🩺', about: '몸 상태를 살핀다',
    services: [
      { id: 'checkup', label: '진찰을 받는다', icon: '📋', about: '아픈 곳이 없는지 본다', replies: ['의사 선생님이 푹 자는 게 최고래요.'] },
      { id: 'medicine', label: '약을 짓는다', icon: '💊', about: '스트레스를 체력 아래로 내린다. 아플수록 비싸다', use: 'clinic', replies: ['으, 써요… 그래도 다 먹었어요.'] },
    ],
  },
];

for (const [name, list] of Object.entries({ talks, people, shops, items })) {
  if (new Set(list.map((x) => x.id)).size !== list.length) throw new Error(`겹치는 id: ${name}`);
}
