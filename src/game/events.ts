// 수확제와 무사수행에서 고를 수 있는 것과 그 글. 승률과 보상은 위키의 계산(world.mjs)이 정하고, 글은 새로 썼다.

import { CONTESTS, REGIONS, TRIP, type Trip } from '../../wiki/시뮬레이션/실행/world.mjs';
import type { Choice } from './choices';

export type Way = Choice & { scene: string };
/** index는 계산에서 쓰는 대회의 순번. 구경에는 없다. */
export type Contest = Choice & { ask: string; ways: Way[]; index?: number; win?: string; lose?: string };
const way = (id: string, label: string, icon: string, about: string, scene: string): Way => ({ id, label, icon, about, scene });

/** 해마다 수확제가 열리는 달 */
export const FESTIVAL_MONTH = 10;
export const contests: Contest[] = [
  {
    id: 'fight', label: '무술대회', icon: '⚔️', about: '실력을 겨룬다', ask: '어떻게 싸울까요?', index: CONTESTS.indexOf('무술대회'),
    win: '결승에서도 이겼습니다! 국왕이 직접 은사의 검을 건넵니다.', lose: '관중의 박수를 받으며 경기장을 내려왔습니다.',
    ways: [
      way('attack', '먼저 공격한다', '💥', '빠르게 몰아붙인다', '신호가 울리자마자 앞으로 뛰어들었습니다. 관중석에서 함성이 터집니다.'),
      way('defend', '침착하게 막는다', '🛡️', '빈틈을 기다린다', '상대의 움직임을 끝까지 지켜보며 한 걸음씩 자리를 지켰습니다.'),
      way('magic', '마법으로 겨룬다', '🔮', '거리를 두고 싸운다', '손끝에서 피어난 빛이 경기장을 환하게 물들였습니다.'),
    ],
  },
  {
    id: 'painting', label: '왕국 예술제', icon: '🎨', about: '그려 둔 그림 가운데 가장 잘된 것을 낸다', ask: '그림에 어떤 이름을 붙일까요?', index: CONTESTS.indexOf('왕국 예술제'),
    win: '가장 뛰어난 그림으로 뽑혔습니다! 상으로 명장의 붓을 받았습니다.', lose: '다른 그림이 상을 받았습니다.',
    ways: [
      way('landscape', '풍경', '🏞️', '창밖의 가을 들판', '‘가을 들판’이라는 이름표 앞에 사람들이 걸음을 멈춥니다.'),
      way('portrait', '아버지의 얼굴', '🖼️', '가장 잘 아는 사람', '그림 속 아버지는 조금 더 젊고, 조금 더 웃고 있습니다.'),
      way('dream', '꿈에서 본 것', '🌌', '아무도 모르는 풍경', '‘꿈에서 본 것’이라는 이름표를 붙였습니다. 심사위원이 한참 고개를 갸웃합니다.'),
    ],
  },
  {
    id: 'cooking', label: '요리대회', icon: '🍳', about: '음식 솜씨를 보인다', ask: '무엇을 만들까요?', index: CONTESTS.indexOf('요리대회'),
    win: '심사위원 모두가 빈 그릇을 들어 올렸습니다. 우승입니다! 상으로 받은 극락조의 알은 다음 달에 깨어납니다.', lose: '맛있다는 말은 들었지만 우승은 다른 사람이었습니다.',
    ways: [
      way('stew', '가을 채소 스튜', '🍲', '오래 끓여 깊은 맛', '김이 오르는 냄비 앞에 심사위원들이 숟가락을 들고 모였습니다.'),
      way('pie', '사과 파이', '🥧', '갓 딴 사과로 굽는다', '고소한 냄새가 광장 끝까지 퍼졌습니다.'),
      way('fish', '생선 통구이', '🐟', '불 조절이 중요하다', '노릇하게 구운 껍질이 바삭 소리를 냅니다.'),
    ],
  },
  {
    id: 'ball', label: '댄스파티', icon: '💃', about: '궁정 악단에 맞춰 춤춘다', ask: '어떤 춤을 출까요?', index: CONTESTS.indexOf('댄스대회'),
    win: '가장 오래 박수를 받았습니다. 우승입니다! 상으로 귀부인의 반지를 받았습니다.', lose: '즐겁게 추었지만 우승은 다른 사람이었습니다.',
    ways: [
      way('waltz', '우아한 왈츠', '🎻', '천천히 크게 돈다', '치맛자락이 원을 그릴 때마다 작은 탄성이 들립니다.'),
      way('folk', '흥겨운 민속춤', '🪘', '발을 구르며 뛴다', '어느새 모두가 박자에 맞춰 손뼉을 치고 있습니다.'),
      way('solo', '혼자 추는 춤', '🌟', '무대 가운데로 나간다', '음악이 멎은 뒤에도 잠시 아무도 움직이지 않았습니다.'),
    ],
  },
  {
    id: 'stroll', label: '구경한다', icon: '🎡', about: '대회에 나가지 않고 즐긴다', ask: '무엇을 보러 갈까요?',
    ways: [
      way('stalls', '먹거리 노점', '🍡', '맛있는 것을 찾아다닌다', '두 손 가득 간식을 들고 광장을 한 바퀴 돌았습니다.'),
      way('show', '인형극', '🎭', '맨 앞자리에서 본다', '용사가 나오는 장면에서 아버지를 힐끗 보며 웃습니다.'),
      way('fireworks', '불꽃놀이', '🎆', '언덕 위에서 본다', '밤하늘에 커다란 꽃이 피었습니다. 내년에도 함께 오기로 했습니다.'),
    ],
  },
];

export const ADVENTURE = TRIP;
export type Region = Choice & { index: number; arrive: string; views: string[]; hunt: string };
const region = (index: number, label: string, icon: string, about: string, arrive: string, hunt: string, views: string[]): Region =>
  ({ id: REGIONS[index], index, label, icon, about, arrive, hunt, views });
export const regions: Region[] = [
  region(0, '동부 수풀지대', '🌲', '가장 쉽다. 요정과 엘프가 산다고 한다', '나뭇잎 사이로 햇빛이 쏟아집니다.', '산고양이, 드래곤 모도키', ['이끼 낀 오솔길을 걸었습니다.', '딱따구리 소리를 들으며 쉬었습니다.']),
  region(1, '남부 폭포지대', '🏞️', '조금 어렵다. 폭포 뒤에서 요정이 논다고 한다', '물보라에 무지개가 걸렸습니다.', '피쉬맨, 페치피쉬', ['물가를 따라 걸었습니다.', '물고기가 뛰어오르는 것을 구경했습니다.']),
  region(2, '북부 빙산지대', '🏔️', '어렵다. 얼음 다리 너머에 성소가 있다', '내쉬는 숨이 하얗게 얼어붙습니다.', '은색 늑대, 아이스 볼', ['눈 밟는 소리만 들으며 걸었습니다.', '구름이 발아래로 흘러가는 것을 보았습니다.']),
  region(3, '서부 사막지대', '🏜️', '가장 어렵다. 용의 유적과 마왕의 별장이 있다', '모래 언덕이 끝없이 펼쳐집니다.', '악마, 드래곤, 헬파이어', ['바람이 발자국을 지우는 것을 보았습니다.', '작은 오아시스에서 목을 축였습니다.']),
];
export const regionOf = (id: string | null) => regions.find((r) => r.id === id);

/** 무사수행의 목적. 같은 지역에서 구별되는 이름이다. */
export const goalId = (t: Trip) => [t.kind, t.index ?? t.stat ?? ''].join(':');
export const STROLL = 'stroll';
export const stroll: Choice = { id: STROLL, label: '그냥 둘러본다', icon: '🥾', about: '싸우지 않고 경치를 즐긴다' };
type Goal = { icon: string; label: string; about: string; win: string };
const goals: Record<string, (t: Trip) => Goal> = {
  현상범: ({ name }) => ({ icon: '📜', label: `현상범 ${name}`, about: '전사평가와 마법평가 중 높은 쪽, 현상금, 갑옷', win: `${name}을(를) 붙잡아 현상금을 받았습니다.` }),
  사냥: ({ region: r }) => ({ icon: '⚔️', label: '몬스터 사냥', about: `${regions[r].hunt}. 전리품을 얻지만 업보가 9 쌓인다`, win: '몬스터를 물리쳤습니다.' }),
  보물상자: ({ name }) => ({ icon: '🧰', label: '숨겨진 보물상자', about: `${name}이(가) 들어 있다는 소문이 있다`, win: '먼지 쌓인 상자를 열었습니다.' }),
  요정: ({ name }) => name === '요리'
    ? { icon: '🧚', label: '요정의 다과회', about: '요리를 배우고 스트레스가 모두 풀린다', win: '요정들과 과자를 굽고 차를 마셨습니다.' }
    : { icon: '🧚', label: '요정의 무도회', about: '예술을 배우고 스트레스가 모두 풀린다', win: '달빛 아래에서 요정들과 춤을 추었습니다.' },
  '엘프의 영목': () => ({ icon: '🌳', label: '엘프의 영목', about: '마력·항마력·마법기술 +5, 전투기술 −5', win: '영목에 손을 대자 따뜻한 기운이 흘러들었습니다.' }),
  유니콘: () => ({ icon: '🦄', label: '뿔피리를 분다', about: '유니콘의 뿔피리를 쓴다. 감수성 +50', win: '안개 속에서 유니콘이 걸어 나왔습니다.' }),
  오아시스: () => ({ icon: '🏝️', label: '오아시스의 정령', about: '정령의 반지를 돌려준다. 기품 +50, 한 해 뒤에 2,000G와 감수성 +100', win: '정령이 반지를 받고 한 해 뒤에 다시 만나자고 약속했습니다.' }),
  '악마의 동굴': () => ({ icon: '🕳️', label: '악마의 동굴', about: '펜던트를 바친다. 기품·매력 +100, 마력 +10. 도덕성은 0이 된다', win: '동굴 안쪽에서 낮은 웃음소리가 들렸습니다. 거래가 끝났습니다.' }),
  '드래곤 유스': () => ({ icon: '🐉', label: '용의 유적', about: '문을 지키는 젊은 용을 이기면 늙은 용을 만난다', win: '늙은 용이 옛이야기를 들려주고 용의 옷을 선물했습니다.' }),
  제단: () => ({ icon: '⛩️', label: '제단의 무신', about: '아주 강하다. 이기면 무신의 검을 얻는다', win: '무신이 고개를 숙이고 검을 내주었습니다.' }),
  '행인 습격': () => ({ icon: '🥷', label: '행인을 습격한다', about: '돈을 빼앗는다. 업보 +15, 도덕성·신앙심 −5', win: '행인이 짐을 버리고 달아났습니다.' }),
  마왕: ({ stat }) => stat
    ? { icon: '👿', label: `마왕과의 거래: ${stat}`, about: `${stat}이(가) 크게 오르는 대신 신앙심 −10, 업보 +25`, win: '마왕이 손가락을 튕기자 온몸에 힘이 돌았습니다.' }
    : { icon: '👿', label: '마왕의 별장', about: '신앙심이 약해 유혹에 넘어간다. 업보 +50', win: '마왕의 말솜씨에 넘어가고 말았습니다.' },
};
/** 받침에 맞춰 을/를, 이/가, 은/는을 고른다. */
export const josa = (text: string) => text.replace(/(.)(을\(를\)|이\(가\)|은\(는\))/g, (_, c: string, j: string) => c + ((c.charCodeAt(0) - 0xac00) % 28 > 0 ? j[0] : j[2]));
export const goalOf = (t: Trip): Goal => {
  const g = goals[t.kind](t);
  return { ...g, about: josa(g.about), win: josa(g.win) };
};
export const TRIP_LOST = '힘이 모자라 물러났습니다. 집사 큐브가 집까지 데려다주었습니다.';

/** 저절로 일어난 일을 알리는 글 */
export const noteText: Record<string, string> = {
  생일: '🎂 생일입니다! 50G로 선물을 사 주었습니다. 스트레스가 20 줄었습니다.',
  목걸이: '📿 비너스의 목걸이에서 정령이 나타나 축복했습니다. 기품·매력·감수성이 나이만큼 올랐습니다.',
  폭염: '🥵 폭염에 지쳐 체력이 3분의 1 줄었습니다. 의상점에서 하복을 사면 막을 수 있습니다.',
  한파: '🥶 한파에 앓아 체력이 3분의 1 줄었습니다. 의상점에서 동복을 사면 막을 수 있습니다.',
  하사금: '👑 새해를 맞아 국왕이 하사금을 내렸습니다.',
  아버지: '🎁 아버지의 생일에 딸이 선물을 준비했습니다. 소지품에서 볼 수 있습니다.',
  정령: '🏝️ 오아시스의 정령이 약속을 지켰습니다. 2,000G를 받고 감수성이 100 올랐습니다.',
  알: '🐣 극락조의 알이 깨어났습니다. 감수성이 100 올랐습니다.',
  요정: '🧚 요정이 집으로 찾아와 요정의 드레스를 선물했습니다.',
  발키리: '🪽 발키리가 찾아와 그동안의 수련을 칭찬하고 힘을 나누어 주었습니다.',
  그림: '🖼️ 100G를 들여 그림 한 점을 완성했습니다. 수확제의 왕국 예술제에 낼 수 있습니다.',
  인어: '🧜 바다에서 만난 인어에게 눈물을 돌려주었습니다.',
};
