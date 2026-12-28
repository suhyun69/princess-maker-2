// 수확제와 무사수행에서 고를 수 있는 것. 지역과 만나는 상대는 임시로 정했고, 글은 새로 썼다.

import type { Choice } from './choices';

export type Way = Choice & { scene: string };
export type Contest = Choice & { ask: string; ways: Way[]; /** 드레스를 입어야 한다 */ dress?: boolean };
const way = (id: string, label: string, icon: string, about: string, scene: string): Way => ({ id, label, icon, about, scene });

/** 해마다 수확제가 열리는 달 */
export const FESTIVAL_MONTH = 10;
export const contests: Contest[] = [
  {
    id: 'fight', label: '무술대회', icon: '⚔️', about: '실력을 겨룬다', ask: '어떻게 싸울까요?',
    ways: [
      way('attack', '먼저 공격한다', '💥', '빠르게 몰아붙인다', '신호가 울리자마자 앞으로 뛰어들었습니다. 관중석에서 함성이 터집니다.'),
      way('defend', '침착하게 막는다', '🛡️', '빈틈을 기다린다', '상대의 움직임을 끝까지 지켜보며 한 걸음씩 자리를 지켰습니다.'),
      way('magic', '마법으로 겨룬다', '🔮', '거리를 두고 싸운다', '손끝에서 피어난 빛이 경기장을 환하게 물들였습니다.'),
    ],
  },
  {
    id: 'painting', label: '미술대회', icon: '🎨', about: '그림을 출품한다', ask: '무엇을 그릴까요?',
    ways: [
      way('landscape', '풍경', '🏞️', '창밖의 가을 들판', '노랗게 익은 들판을 담은 그림 앞에 사람들이 걸음을 멈춥니다.'),
      way('portrait', '아버지의 얼굴', '🖼️', '가장 잘 아는 사람', '그림 속 아버지는 조금 더 젊고, 조금 더 웃고 있습니다.'),
      way('dream', '꿈에서 본 것', '🌌', '아무도 모르는 풍경', '하늘을 나는 고래를 그렸습니다. 심사위원이 한참 고개를 갸웃합니다.'),
    ],
  },
  {
    id: 'cooking', label: '요리대회', icon: '🍳', about: '음식 솜씨를 보인다', ask: '무엇을 만들까요?',
    ways: [
      way('stew', '가을 채소 스튜', '🍲', '오래 끓여 깊은 맛', '김이 오르는 냄비 앞에 심사위원들이 숟가락을 들고 모였습니다.'),
      way('pie', '사과 파이', '🥧', '갓 딴 사과로 굽는다', '고소한 냄새가 광장 끝까지 퍼졌습니다.'),
      way('fish', '생선 통구이', '🐟', '불 조절이 중요하다', '노릇하게 구운 껍질이 바삭 소리를 냅니다.'),
    ],
  },
  {
    id: 'ball', label: '댄스파티', icon: '💃', about: '궁정 악단에 맞춰 춤춘다', ask: '어떤 춤을 출까요?', dress: true,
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

export const ADVENTURE = '무사수행';
/** 한 번 떠나면 움직일 수 있는 횟수. 한 번이 이틀이라 열흘이다. */
export const TRIP_TURNS = 5;
export type Foe = { id: string; name: string; icon: string; appear: string; talk: string };
export type Region = Choice & { arrive: string; views: string[]; finds: string[]; foes: Foe[] };
const foe = (id: string, name: string, icon: string, appear: string, talk: string): Foe => ({ id, name, icon, appear, talk });
export const regions: Region[] = [
  {
    id: 'forest', label: '동쪽 숲', icon: '🌲', about: '나무가 우거진 가까운 숲', arrive: '나뭇잎 사이로 햇빛이 쏟아집니다.',
    views: ['이끼 낀 오솔길이 이어집니다.', '멀리서 딱따구리 소리가 들립니다.'],
    finds: ['나무 밑동에서 버섯을 발견했습니다.', '오래된 이정표를 찾았습니다. 글씨는 지워져 있습니다.'],
    foes: [
      foe('boar', '큰 멧돼지', '🐗', '덤불이 흔들리더니 큰 멧돼지가 나타났습니다.', '멧돼지는 코를 킁킁대더니 도토리 쪽으로 가 버렸습니다.'),
      foe('wolf', '숲의 늑대', '🐺', '늑대 한 마리가 길을 막고 섰습니다.', '늑대는 가만히 눈을 맞추다가 조용히 물러났습니다.'),
      foe('fairy', '장난꾸러기 요정', '🧚', '누군가 머리카락을 잡아당깁니다. 요정입니다!', '"심심했는데 잘됐다!" 요정이 숲의 지름길을 알려 줍니다.'),
    ],
  },
  {
    id: 'desert', label: '서쪽 사막', icon: '🏜️', about: '낮은 뜨겁고 밤은 추운 땅', arrive: '모래 언덕이 끝없이 펼쳐집니다.',
    views: ['바람이 발자국을 지웁니다.', '지평선이 아지랑이에 흔들립니다.'],
    finds: ['모래 속에서 깨진 항아리를 찾았습니다.', '작은 오아시스에서 목을 축였습니다.'],
    foes: [
      foe('scorpion', '모래 전갈', '🦂', '발밑의 모래가 솟더니 커다란 전갈이 나왔습니다.', '말이 통하지 않지만, 가만히 있으니 전갈도 가만히 있습니다.'),
      foe('bandit', '떠돌이 도적', '🥷', '"가진 걸 내놔!" 복면을 쓴 도적이 나타났습니다.', '사정을 들어 보니 며칠을 굶었답니다. 빵을 나누어 주었습니다.'),
      foe('cactus', '춤추는 선인장', '🌵', '선인장이… 춤을 추고 있습니다?', '함께 몸을 흔들어 주자 선인장이 꽃을 피웠습니다.'),
    ],
  },
  {
    id: 'lake', label: '남쪽 호수', icon: '🏞️', about: '물이 맑은 넓은 호수', arrive: '잔잔한 수면에 구름이 비칩니다.',
    views: ['물가를 따라 갈대가 흔들립니다.', '물고기가 뛰어올라 동그란 물결이 번집니다.'],
    finds: ['반짝이는 조약돌을 주웠습니다.', '낡은 나룻배를 발견했습니다.'],
    foes: [
      foe('crab', '거대 게', '🦀', '바위인 줄 알았던 것이 집게를 들어 올립니다.', '게는 옆으로 옆으로 걸어 길을 비켜 주었습니다.'),
      foe('spirit', '물의 정령', '💧', '물기둥이 솟아 사람 모양이 되었습니다.', '"물을 더럽히지 않는다면 지나가도 좋다." 정령이 고개를 끄덕입니다.'),
      foe('turtle', '길 잃은 거북', '🐢', '커다란 거북이 느릿느릿 다가옵니다.', '호수로 가는 길을 알려 주자 거북이 천천히 고개를 숙입니다.'),
    ],
  },
  {
    id: 'mountain', label: '북쪽 설산', icon: '🏔️', about: '눈이 녹지 않는 험한 산', arrive: '내쉬는 숨이 하얗게 얼어붙습니다.',
    views: ['눈 밟는 소리만 들립니다.', '구름이 발아래로 흘러갑니다.'],
    finds: ['얼음 속에 핀 꽃을 보았습니다.', '바람을 피할 동굴을 찾았습니다.'],
    foes: [
      foe('snowman', '움직이는 눈사람', '⛄', '눈사람이 이쪽으로 고개를 돌렸습니다.', '목도리를 고쳐 매 주자 눈사람이 손을 흔듭니다.'),
      foe('bear', '흰 곰', '🐻‍❄️', '눈보라 사이로 커다란 흰 곰이 보입니다.', '낮은 목소리로 달래자 곰은 하품을 하고 돌아섰습니다.'),
      foe('dragon', '작은 용', '🐉', '날개를 접은 작은 용이 앞에 내려앉았습니다.', '"인간이 여기까지 오다니 드문 일이군." 용은 옛이야기를 들려주었습니다.'),
    ],
  },
];
export const regionOf = (id: string | null) => regions.find((r) => r.id === id);

export const roamChoices = [
  { id: 'forward', label: '앞으로 나아간다', icon: '🥾', about: '무엇이 나올지 모른다' },
  { id: 'search', label: '주위를 살핀다', icon: '🔍', about: '숨은 것이 있는지 찾는다' },
  { id: 'camp', label: '야영한다', icon: '⛺', about: '불을 피우고 쉰다' },
  { id: 'home', label: '집으로 돌아간다', icon: '🏠', about: '무사수행을 마친다' },
] as const satisfies Choice[];
export const foeChoices = [
  { id: 'fight', label: '맞서 싸운다', icon: '⚔️', about: '물러서지 않는다' },
  { id: 'talk', label: '말을 건다', icon: '💬', about: '싸우지 않고 풀어 본다' },
  { id: 'flee', label: '피한다', icon: '💨', about: '들키지 않게 물러난다' },
] as const satisfies Choice[];
