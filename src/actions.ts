// 출처: princess-maker-2-ending-system-analysis.md 5.1절(근무·교육).
// 이벤트(5.2~5.4절)는 다루지 않는다.
// 5.1절 표에 없는 항목은 주석으로 출처 절을 적는다.

import { directRules, rulesOfJob } from './rules';

export type Action = {
  name: string;
  /** 증가시키는 능력치 */
  up?: string[];
  /** 감소시키는 능력치 */
  down?: string[];
  /** 능력치를 거치지 않고 이력·관계로 직접 충족에 기여하는 판정 규칙 */
  rules?: string[];
};

/** 유급 근무는 모두 스트레스가 쌓이고 근무 이력을 남긴다. */
const work = (job: string, up: string[], down: string[]): Action => ({
  name: `${job} 근무`,
  up: [...up, '스트레스'],
  down,
  rules: rulesOfJob(job),
});
const action = (name: string, effects: Omit<Action, 'name'>): Action => ({ name, ...effects });

export const actions: Action[] = [
  // 5.1 근무
  work('농장', ['체력', '근력'], ['기품']),
  work('벌목', ['근력'], ['기품']),
  work('탁아소', ['감수성'], ['매력']),
  work('교회', ['도덕성', '신앙심'], ['업보']),
  work('여관', ['청소세탁'], ['전투기술']),
  work('식당', ['요리'], ['전투기술']),
  work('미용실', ['감수성'], ['근력']),
  work('건축', ['체력'], ['매력']),
  work('사냥', ['체력', '전투기술', '업보'], ['매력']),
  work('묘지', ['감수성', '항마력'], ['매력']),
  work('가정교사', ['도덕성'], ['매력']),
  work('주점', ['요리', '화술'], ['지능']),
  // 2.4에만 있고 능력치 효과는 적혀 있지 않다.
  action('어둠의 주점 근무', { rules: rulesOfJob('어둠의 주점') }),
  action('밤의 전당 근무', { rules: rulesOfJob('밤의 전당') }),
  action('집안일', {
    up: ['요리', '청소세탁', '성품', '스트레스'], down: ['감수성'],
  }),
  // 5.1 교육
  action('검술 교육', { up: ['전투기술', '공격력', '스트레스'] }),
  action('격투술 교육', { up: ['전투기술', '방어력', '스트레스'] }),
  action('전략 교육', { up: ['지능', '전투기술'], down: ['감수성'] }),
  action('마법 교육', { up: ['마법기술', '마력', '스트레스'] }),
  action('신학 교육', { up: ['지능', '신앙심', '항마력', '스트레스'] }),
  action('자연과학 교육', { up: ['지능'], down: ['신앙심', '항마력'] }),
  action('시문학 교육', { up: ['지능', '감수성', '예술', '스트레스'] }),
  action('예법 교육', { up: ['기품', '예의범절', '스트레스'] }),
  action('미술 교육', {
    up: ['예술', '감수성', '스트레스'], rules: [directRules.painting],
  }),
  action('무용 교육', {
    up: ['예술', '체력', '매력', '스트레스'], rules: [directRules.dance],
  }),
  // 문서의 '컨디션 회복'을 스트레스 감소로 해석했다.
  action('휴식·바캉스', { down: ['스트레스'] }),
];
