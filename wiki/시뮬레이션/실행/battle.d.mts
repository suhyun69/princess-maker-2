/** battle.mjs의 타입 */
/** 때린 쪽(1은 딸), 마법인지, 피해(0이면 빗나감), 일격인지 */
export type Blow = [mine: number, magic: number, damage: number, critical: number];
/** 한 번의 만남. how: 쓰러뜨림, 달아남, 판정, 쓰러짐, 물러남, 대화, 숨음 */
export type Clash = { foe: string; win: boolean; how: string; log: Blow[]; gold: number; loot: string | null };
export const HUNTS: number;
