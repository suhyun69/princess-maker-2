// 엔딩 판정. 순서와 기준은 문서 1.3, 1.4, 2장을 따르며 rules.ts의 조건 문구와 같아야 한다.

export type FinalState = {
  /** 능력치·기술·평가치 */
  v: Record<string, number>;
  /** 근무 이름('농장' 등) → 가중 점수 */
  jobScores: Record<string, number>;
  paintingCount: number;
  danceCount: number;
  /** 왕가의 하프. 왕궁에서 어릿광대를 여러 번 만나면 얻는다. */
  harp?: boolean;
};

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';
export const gradeOf = (reputation: number): Grade =>
  reputation >= 421 ? 'S' : reputation >= 381 ? 'A' : reputation >= 311 ? 'B' : reputation >= 211 ? 'C' : 'D';

/** C01~C14, D01~D14의 순서 */
export const jobOrder = [
  '탁아소', '여관', '농장', '교회', '식당', '벌목', '미용실', '건축',
  '사냥', '묘지', '가정교사', '주점', '어둠의 주점', '밤의 전당',
];
const otherSkills = [
  '전투기술', '공격력', '방어력', '마법기술', '마력', '항마력', '예의범절', '화술', '요리', '청소세탁', '성품',
];

function karma({ v }: FinalState): string {
  if (gradeOf(v.전사평가) !== 'D') {
    if (v.기품 < 200) return 'K04';
    return v.매력 >= 200 ? 'K02' : 'K03';
  }
  if (v.기품 >= 200 && v.매력 >= 200 && v.화술 >= 70 && v.성품 >= 70) return 'K05';
  return v.매력 < 200 && v.화술 >= 70 ? 'K06' : 'K07';
}

function art(s: FinalState): string {
  if (s.v.화술 >= 80 && s.harp) return 'A01';
  if (s.v.지능 >= 300) return 'A02';
  return s.paintingCount >= s.danceCount ? 'A03' : 'A04';
}

function even(s: FinalState, grade: Grade, jobScoreMin: number): string {
  const { 지능, 도덕성, 신앙심, 기품 } = s.v;
  if (grade === 'S') return 기품 >= 800 ? 'M01' : 'M02';
  if (grade === 'A' || grade === 'B') {
    const pick = 지능 >= 도덕성 && 지능 >= 신앙심 ? 0 : 도덕성 >= 신앙심 ? 1 : 2;
    return (grade === 'A' ? ['M03', 'M04', 'M05'] : ['M06', 'M07', 'M08'])[pick];
  }
  let best = 14;
  let bestScore = 0;
  jobOrder.forEach((job, i) => {
    const score = s.jobScores[job] ?? 0;
    if (score >= jobScoreMin && score > bestScore) [best, bestScore] = [i, score];
  });
  return `${grade}${String(best + 1).padStart(2, '0')}`;
}

function fighter(v: Record<string, number>, grade: Grade): string {
  if (grade === 'C' || grade === 'D') return v.도덕성 >= (grade === 'C' ? 30 : 50) ? 'F06' : 'F07';
  if (v.도덕성 < 30) return 'F08';
  if (grade === 'S') return v.감수성 > v.지능 && v.감수성 > v.신앙심 ? 'F01' : 'F02';
  if (grade === 'A') return v.기품 >= 100 ? 'F03' : 'F05';
  return v.기품 >= 150 ? 'F04' : 'F05';
}

function magic(v: Record<string, number>, grade: Grade): string {
  if (grade === 'S' || grade === 'A') {
    if (v.도덕성 < 50) return 'G04';
    if (grade === 'A') return 'G03';
    return v.감수성 > v.지능 && v.감수성 > v.신앙심 ? 'G01' : 'G02';
  }
  if (grade === 'B') return 'G05';
  if (grade === 'C') return 'G06';
  return v.기품 >= 100 ? 'G07' : 'G08';
}

function social(v: Record<string, number>, grade: Grade): string {
  if (grade === 'S') return v.매력 < 500 ? 'S01' : 'S02';
  if (grade === 'A') return 'S02';
  if (grade === 'B') return v.기품 >= v.매력 ? 'S03' : 'S04';
  if (grade === 'C') return v.지능 >= v.감수성 ? 'S05' : 'S06';
  return v.매력 >= 150 ? 'S07' : 'S08';
}

/** 끝까지 살아남은 경우의 엔딩 id */
export function judge(s: FinalState, { jobScoreMin = 10, evenS = 421, evenA = 381, evenB = 311, evenC = 211 } = {}): string {
  const { v } = s;
  if (v.업보 >= 500 && v.전사평가 >= 300 && v.마법평가 >= 200) return 'K01';
  if ((v.도덕성 <= 0 && v.업보 >= 100) || (v.도덕성 < 30 && v.업보 >= 250)) return karma(s);
  if (otherSkills.every((k) => v.예술 > v[k])) return art(s);

  const scores = [v.전사평가, v.마법평가, v.사교평가, v.가사평가];
  const top = Math.max(...scores);
  const grade = gradeOf(top);
  if (top - Math.min(...scores) < 50) return even(s, top >= evenS ? 'S' : top >= evenA ? 'A' : top >= evenB ? 'B' : top >= evenC ? 'C' : 'D', jobScoreMin);
  // 동점이면 전사 → 마법 → 사교 → 가사 순서(문서 1.4)
  return [() => fighter(v, grade), () => magic(v, grade), () => social(v, grade), () => 'H01'][scores.indexOf(top)]();
}
