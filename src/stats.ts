// 출처: princess-maker-2-ending-system-analysis.md 4.2(기본 능력치·동적 수치), 4.3(기술·평가치)

const basics = [
  '체력', '근력', '지능', '기품', '매력', '도덕성', '신앙심', '감수성', '업보', '스트레스',
];
/** 평가치별 바탕 기술. 정확한 계산식은 문서에 없고 기여 관계만 나와 있다. */
export const reputationSkills: Record<string, string[]> = {
  전사평가: ['전투기술', '공격력', '방어력'],
  마법평가: ['마법기술', '마력', '항마력'],
  사교평가: ['예의범절', '예술', '화술'],
  가사평가: ['요리', '청소세탁', '성품'],
};
const skills = Object.values(reputationSkills).flat();

export const stats = [...basics, ...skills];
export const reputations = Object.keys(reputationSkills);
const measures = [...stats, ...reputations];

/** 문구에 능력치 이름이 그대로 드러나지 않아 따로 풀어 써야 하는 규칙 */
const implied: [pattern: RegExp, stats: string[]][] = [
  // 편차와 우세는 4대 평가치를 서로 비교해 정해진다.
  [/편차/, reputations],
  [/감수성 조건 미충족/, ['감수성', '지능', '신앙심']],
  [/예술이 .*최고/, skills],
  [/고급창부·사기꾼 조건 미충족/, ['기품', '매력', '화술', '성품']],
  // 마왕 조건(전사·마법평가, 업보)과 일반 업보 조건(도덕성, 업보)에 모두 해당하지 않는 경우
  [/업보 계열 조건 미충족/, ['업보', '도덕성', '전사평가', '마법평가']],
];

/** 규칙이 참조하는 능력치와 평가치. 이력·관계·아이템만 보는 규칙은 빈 배열이다. */
export function statsOfRule(rule: string): string[] {
  const used = new Set(measures.filter((s) => rule.includes(s)));
  for (const [pattern, extra] of implied) {
    if (pattern.test(rule)) extra.forEach((s) => used.add(s));
  }
  return measures.filter((s) => used.has(s));
}
