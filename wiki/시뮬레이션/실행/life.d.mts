/** life.mjs의 타입 */
import type { Value, WorldPlay } from './world.mjs';
export type Zodiac = { name: string; from: [number, number]; guardian: string; start: Record<string, number> };
export const ZODIACS: Zodiac[];
export function zodiacOf(month: number, day: number): Zodiac;
export const DAYS: number;
export const FULL_BONUS: number;
export const STUDY_NAMES: string[];
export function wageStep(days: number): number;
export function studyStep(times: number): number;
export function payRates(name: string): number[] | undefined;
export function gainRates(name: string, stat: string): number[] | undefined;
export const DIETS: Record<string, { gold: number; health: number }>;
export type RestData = { name: string; when: 'well' | 'sick' | 'bad'; gold: number };
export const RESTS: Record<string, RestData>;
export type Calendar = { order: number[]; birthday: number; summer: number; winter: number; newYear: number; father: number; harvest: number };
export type Life = {
  /** 식단이 정하는 한 달의 끝 */
  close(p: WorldPlay): void;
  restOf(p: WorldPlay, kind: string, relief: number): { gold: number; stress: number; sense: number; father: number; cube: number; weight: number };
  bestRest(p: WorldPlay, value: Value, condition: { sick: boolean; bad: boolean }, relief: number): string;
  /** 휴식을 가르는 상태: well, sick, bad */
  stateOf(condition: { sick: boolean; bad: boolean }): string;
  talk(p: WorldPlay, kind: string): void;
  facility(p: WorldPlay, name: string): void;
  costOfFacility(p: WorldPlay, name: string): number;
  canUse(p: WorldPlay, name: string): boolean;
  allowanceOf(p: WorldPlay): number;
  fat(p: WorldPlay): boolean;
  /** 감수성이 n만큼 오르면 가출할 만큼 높아지는지 */
  restless(p: WorldPlay, n: number): boolean;
  barred(p: WorldPlay, job: string): boolean;
  malice(p: WorldPlay): number;
  sickness(p: WorldPlay): number;
  home(p: WorldPlay, name: string): void;
  father(p: WorldPlay, n: number): void;
};
