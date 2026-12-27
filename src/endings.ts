// 출처: princess-maker-2-ending-system-analysis.md 2장(직업 74), 3.2절(게임 오버 1). 결혼(3.1절)은 다루지 않는다.

export type Ending = { id: string; name: string; grade?: string };

export type EndingGroup = {
  key: string;
  label: string;
  /** 판정 순위. 조건이 겹치면 순위가 앞선 계열로 결정된다(문서 1.3). */
  rank: string;
  color: string;
  endings: Ending[];
};

const list = (prefix: string, names: string[], grade?: string): Ending[] =>
  names.map((name, i) => ({
    id: `${prefix}${String(i + 1).padStart(2, '0')}`,
    name,
    grade,
  }));

export const endingGroups: EndingGroup[] = [
  {
    key: 'karma', label: '업보', rank: '1순위', color: '#a14a4a',
    endings: list('K', ['마왕', 'SM 여왕', '암흑가의 보스', '폭력배', '고급창부', '사기꾼', '창부']),
  },
  {
    key: 'art', label: '예술', rank: '2순위', color: '#a1539b',
    endings: list('A', ['광대', '작가', '화가', '무용수']),
  },
  {
    key: 'multi', label: '만능 상급', rank: '3순위', color: '#b58b2a',
    endings: [
      { id: 'M01', name: '여왕', grade: 'S' },
      { id: 'M02', name: '재상', grade: 'S' },
      { id: 'M03', name: '박사', grade: 'A' },
      { id: 'M04', name: '대신', grade: 'A' },
      { id: 'M05', name: '대주교', grade: 'A' },
      { id: 'M06', name: '학사', grade: 'B' },
      { id: 'M07', name: '재판관', grade: 'B' },
      { id: 'M08', name: '수녀', grade: 'B' },
    ],
  },
  {
    key: 'full', label: '만능 C급', rank: '3순위', color: '#8a8a3a',
    endings: list('C', [
      '보모', '여관 직원', '농부', '교회 직원', '요리사',
      '나무꾼', '미용사', '미장이', '사냥꾼', '묘지기',
      '가정교사', '주점 직원', '어둠의 주점원', '밤의 무희', '궁녀',
    ], 'C'),
  },
  {
    key: 'part', label: '만능 D급', rank: '3순위', color: '#6f7a4a',
    endings: list('D', [
      '탁아소 알바', '여관 알바', '농장 알바', '교회 알바', '식당 알바',
      '나무꾼 알바', '미용실 알바', '미장이 알바', '사냥꾼 알바', '묘지기 알바',
      '가정교사 알바', '주점 알바', '어둠의 주점 알바', '밤의 전당 알바', '가사 도우미',
    ], 'D'),
  },
  {
    key: 'fighter', label: '전사', rank: '3순위', color: '#b0643a',
    endings: [
      { id: 'F01', name: '용사', grade: 'S' },
      { id: 'F02', name: '장군', grade: 'S' },
      { id: 'F03', name: '근위대장', grade: 'A' },
      { id: 'F04', name: '기사', grade: 'B' },
      { id: 'F05', name: '무도사범', grade: 'A / B' },
      { id: 'F06', name: '병사', grade: 'C / D' },
      { id: 'F07', name: '용병', grade: 'C / D' },
      { id: 'F08', name: '현상금 사냥꾼', grade: 'B 이상' },
    ],
  },
  {
    key: 'magic', label: '마법', rank: '3순위', color: '#5560b5',
    endings: [
      { id: 'G01', name: '마법용사', grade: 'S' },
      { id: 'G02', name: '왕궁마법사', grade: 'S' },
      { id: 'G03', name: '마법사범', grade: 'A' },
      { id: 'G04', name: '마도사', grade: 'A 이상' },
      { id: 'G05', name: '마법사', grade: 'B' },
      { id: 'G06', name: '점술사', grade: 'C' },
      { id: 'G07', name: '마술사', grade: 'D' },
      { id: 'G08', name: '거리의 광대', grade: 'D' },
    ],
  },
  {
    key: 'social', label: '사교', rank: '3순위', color: '#3f8f9b',
    endings: [
      { id: 'S01', name: '왕비', grade: 'S' },
      { id: 'S02', name: '왕의 후궁', grade: 'S / A' },
      { id: 'S03', name: '백작부인', grade: 'B' },
      { id: 'S04', name: '부호의 처', grade: 'B' },
      { id: 'S05', name: '대상의 처', grade: 'C' },
      { id: 'S06', name: '농부의 처', grade: 'C' },
      { id: 'S07', name: '지주의 첩', grade: 'D' },
      { id: 'S08', name: '이혼녀', grade: 'D' },
    ],
  },
  {
    key: 'house', label: '가사', rank: '3순위', color: '#4a9065',
    endings: list('H', ['신부수업']),
  },
  {
    key: 'over', label: '사망', rank: '조기 종료', color: '#777777',
    endings: list('X', ['사망']),
  },
];
