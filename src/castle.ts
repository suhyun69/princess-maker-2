// 출처: 사용자가 준 '왕궁 대화 가능 인물 및 인맥 증가표'. 엔딩 흐름도, 밸런싱 스튜디오, 게임이 함께 쓴다.

export type Courtier = {
  name: string;
  /** 면회 조건: 예의범절이 이 값 이상 */
  manners: number;
  /** 한 번 만날 때의 인맥 = from ÷ per (소수점은 버린다) */
  from: string;
  per: number;
  /** 한 번에 오르는 최대치 */
  once: number;
  /** 이 인물에게서 얻는 인맥의 누적 한도 */
  total: number;
  /** 인맥 말고 달라지는 것 */
  perk?: string;
};
const courtier = (name: string, manners: number, from: string, per: number, once: number, total: number, perk?: string): Courtier =>
  ({ name, manners, from, per, once, total, perk });

/** 인맥을 주는 인물 */
export const courtiers: Courtier[] = [
  courtier('문지기', 10, '기품', 5, 15, 30),
  // 1회 최대치가 30인 판본도 있다.
  courtier('근위기사', 30, '기품', 8, 25, 50),
  courtier('장군', 50, '매력', 5, 50, 100),
  courtier('장관', 70, '지능', 10, 60, 120, '댄스파티 가산점 (장관 인맥만큼)'),
  courtier('주교', 80, '신앙심', 10, 60, 120, '왕국예술제 심사위원'),
  courtier('귀비', 85, '화술', 10, 10, 120, '요리대회 심사위원'),
  courtier('왕비', 90, '성품', 10, 10, 160),
  courtier('국왕', 95, '전사평가', 10, 99, 290),
];
export const TIES_START = 10;
export const TIES_MAX = 1000;
if (courtiers.reduce((sum, c) => sum + c.total, TIES_START) !== TIES_MAX) throw new Error('인물별 누적 한도의 합이 인맥 최대치와 다름');

/** 인맥 대신 다른 것이 달라지는 인물 */
export const jester = { name: '어릿광대', speech: 40, sense: 15, social: 15, harpAt: 14 };
export const prince = { name: '청년무관', month: 1, bond: 12 };
/** 문서 3.1: 프린세스가 되는 왕자와의 관계 */
export const PRINCESS_BOND = 90;
export const HARP = '왕가의 하프';
