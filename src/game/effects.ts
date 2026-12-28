// 선택의 결과를 붙일 자리. 지금은 아무것도 바꾸지 않는다.
// 나중에 스튜디오의 수치(studio/config.ts)를 읽어 능력치·소지금·신체를 바꾸면 화면은 그대로 쓸 수 있다.

import type { Encounter, Game } from './state';

/** 일정 한 칸을 마쳤을 때 */
export const applyAction = (game: Game, _action: string): Game => game;
/** 한 달이 끝났을 때(식단, 성장 등) */
export const applyMonth = (game: Game): Game => game;
/** 대화, 성, 마을에서 무엇을 했을 때 */
export const applyEncounter = (game: Game, _encounter: Encounter): Game => game;
/** 성의 면회 조건으로 만남을 막을지. 능력치가 오르지 않는 동안은 조건을 보여 주기만 한다. 능력치를 붙일 때 true로 바꾼다. */
export const CASTLE_LOCKS: boolean = false;
/** 값을 치를 수 있는지. 아직 수입이 없어 소지금을 보지 않는다. */
export const canPay = (_game: Game, _price: number): boolean => true;
/** 값을 치른다. 음수면 물건을 판 돈을 받는다. */
export const pay = (game: Game, _price: number): Game => game;
