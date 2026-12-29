// 아이템, 수확제, 행상인, 무사수행, 특수 인물의 계산. 밸런싱 스튜디오, 게임, 위키의 시뮬레이션이 이 파일을 함께 쓴다.
// 효과와 조건은 '아이템'·'이벤트'·'무사수행' 문서를 따른다. 자료에 수치가 없어 정한 값은 '규칙/아이템과 이벤트 계산' 문서에 적었다.

import { createBattle, HUNTS, MONSTERS, PASSERS } from './battle.mjs';
import { calendarOf, createLife, ZODIACS } from './life.mjs';

/** 능력치에 영향을 주는 아이템. max를 적지 않은 소지 아이템은 정해진 한도(stack)까지 겹친다. */
export const ITEMS = {
  곤봉: { kind: '무기', price: 15, give: { 공격력: 3 } },
  '구리 검': { kind: '무기', price: 40, give: { 공격력: 8 } },
  '철제 단검': { kind: '무기', price: 130, iron: true, give: { 공격력: 9 } },
  '철제 장검': { kind: '무기', price: 250, iron: true, give: { 공격력: 12, 전투기술: -2 } },
  양손철검: { kind: '무기', price: 500, iron: true, give: { 공격력: 18, 방어력: -4 } },
  '미스릴 검': { kind: '무기', price: 1200, give: { 공격력: 20 } },
  동방도: { kind: '무기', price: 2000, iron: true, give: { 공격력: 20, 전투기술: 10 } },
  '은사의 검': { kind: '무기', give: { 공격력: 12, 기품: 50 } },
  '발키리의 검': { kind: '무기', give: { 공격력: 25, 방어력: 10, 전투기술: 18 } },
  '무신의 검': { kind: '무기', give: { 공격력: 30, 전투기술: 20 } },
  '가죽 갑옷': { kind: '갑옷', price: 98, give: { 방어력: 8 } },
  '쇠사슬 갑옷': { kind: '갑옷', price: 498, give: { 방어력: 14, 전투기술: -3 } },
  '철 갑옷': { kind: '갑옷', price: 980, iron: true, give: { 방어력: 18, 전투기술: -15 } },
  '미스릴 갑옷': { kind: '갑옷', price: 2980, give: { 방어력: 22, 항마력: 15 } },
  '실크 갑옷': { kind: '갑옷', price: 4480, give: { 방어력: 2, 매력: 50 } },
  '목면 드레스': { kind: '의상', price: 500, give: { 기품: 15 } },
  '실크 드레스': { kind: '의상', price: 2000, age: 13, give: { 기품: 40 } },
  '왕궁의 로브': { kind: '의상', price: 2800, age: 13, give: { 감수성: 40, 도덕성: -30 } },
  '가죽 드레스': { kind: '의상', price: 3000, age: 14, give: { 매력: 50, 도덕성: -20 } },
  '미인의 드레스': { kind: '의상', price: 4000, age: 15, peddler: true, give: { 매력: 40 } },
  '용의 레오타드': { kind: '의상', age: 15, give: { 매력: 28, 항마력: 22 } },
  '악마의 드레스': { kind: '의상', age: 14, give: { 매력: 45, 도덕성: -100 } },
  '요정의 드레스': { kind: '의상', give: { 감수성: 50, 기품: 20 } },
  책: { kind: '소지', price: 120, give: { 지능: 8 } },
  인형: { kind: '소지', price: 120, give: { 감수성: 5 }, once: { 스트레스: -40 } },
  시집: { kind: '소지', price: 400, give: { 감수성: 12 } },
  찻잔: { kind: '소지', price: 500, give: { 기품: 10 } },
  '귀부인의 반지': { kind: '소지', give: { 기품: 25 } },
  '명장의 붓': { kind: '소지', give: { 예술: 50 } },
  '왕가의 하프': { kind: '소지', max: 1, give: { 예술: 50 } },
  '요정의 꿀': { kind: '소지', give: { 매력: 10 } },
  '칠흑의 비늘': { kind: '소지', give: { 방어력: 3 } },
  '얼음의 조각': { kind: '소지', give: { 체력: 10 }, once: { 스트레스: -10 } },
  '은색 모피': { kind: '소지', give: { 항마력: 5 } },
  '드래곤의 이빨': { kind: '소지', rep: { 전사평가: 20 } },
  '아버지의 지팡이': { kind: '소지', max: 1, give: { 마력: 5 } },
  '아버지의 소드': { kind: '소지', max: 1, give: { 공격력: 5 } },
  '아버지의 드레스': { kind: '소지', max: 1, give: { 기품: 10 } },
  '정령의 반지': { kind: '이벤트', price: 1000, peddler: true, max: 1 },
  '유니콘의 뿔피리': { kind: '이벤트', price: 1000, peddler: true, max: 1 },
  '악마의 펜던트': { kind: '이벤트', price: 1200, peddler: true, max: 1 },
  '비너스의 목걸이': { kind: '이벤트', price: 1500, peddler: true, max: 1, give: { 기품: 20, 매력: 20 } },
  '인어의 눈물': { kind: '이벤트', max: 1 },
  '고양이의 눈': { kind: '이벤트', max: 1 },
  '고대의 우유': { kind: '이벤트', max: 1 },
};
const WEAR = ['무기', '갑옷', '의상'];
const shop = Object.entries(ITEMS).filter(([, i]) => i.price && !i.peddler).map(([n]) => n);
const PEDDLER_AT = [1000, 2000, 5000];
/** 하복과 동복의 값 */
export const SEASON_PRICE = { summer: 70, winter: 120 };

export const REGIONS = ['동부', '남부', '북부', '서부'];
/** 한 번만 여는 보물상자: 지역, 아이템이나 돈. 돈이 든 상자는 지역마다 하나로 묶었다. */
const CHESTS = [[1, '요정의 꿀'], [2, '얼음의 조각'], [2, '동방도'], [3, '드래곤의 이빨'], [1, '칠흑의 비늘'], [0, '고대의 우유'], [0, 470], [1, 300], [2, 400], [3, 1750]];
/** 현상범: 지역, 오르는 평가의 최소와 최대, 현상금, 갑옷 */
const BOUNTIES = [
  { name: '버나자드', region: 0, rep: [20, 30], gold: 530, item: '가죽 갑옷' },
  { name: '바니스타', region: 1, rep: [30, 50], gold: 1786, item: '쇠사슬 갑옷' },
  { name: '카스티유', region: 2, rep: [30, 50], gold: 3886, item: '미스릴 갑옷' },
];
/** 요정의 다과회와 무도회: 지역, 필요한 감수성, 기술, 최소와 최대 */
const FAIRIES = [
  { region: 0, sense: 150, skill: '요리', gain: [25, 35] }, { region: 1, sense: 30, skill: '요리', gain: [7, 15] },
  { region: 0, sense: 100, skill: '예술', gain: [5, 10] }, { region: 1, sense: 200, skill: '예술', gain: [10, 20] },
];
/** 기술이 늘면 찾아오는 스승. visits: 필요한 횟수와 평가, 받는 것. trips면 무사수행도 횟수에 넣는다. */
const MASTERS = [
  { name: '발키리', count: 'fight', rating: '전사평가', trips: true, visits: [[6, 100, { 전투기술: 3 }], [12, 200, { 공격력: 4 }], [24, 300, { 방어력: 5 }], [48, 400, '발키리의 검']] },
  { name: '페이', count: 'magic', rating: '마법평가', visits: [[4, 100, { 마법기술: 3 }], [8, 200, { 마력: 4 }], [16, 300, { 항마력: 5 }]] },
  { name: '도모보이', count: 'house', rating: '가사평가', visits: [[15, 100, { 요리: 3 }], [30, 200, { 청소세탁: 4 }], [60, 300, { 성품: 5 }]] },
];
/** 발키리가 마지막에 검을 줄 때 필요한 검술·격투술 교육 횟수 */
const SWORD_DRILLS = 24;
const DEVIL_STATS = ['체력', '근력', '지능', '기품', '매력'];
export const CONTESTS = ['무술대회', '요리대회', '댄스대회', '왕국 예술제'];
export const TRIP = '무사수행';

/** 비만이어도 입을 수 있는 옷 */
const LOOSE = new Set(['목면 드레스', '미인의 드레스']);
const mid = ([a, b]) => (a + b) / 2;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * at: 이름 → 배열 위치, REP: 평가가 시작하는 위치, fieldOf: 위치 → 평가 순번(기술이 아니면 -1),
 * max: 행동으로 오르는 상한, rate·cap: 평가 배율과 행동만으로 얻는 평가 상한, set: 아이템과 이벤트, 생활의 수치
 */
export function createWorld({ at, REP, fieldOf, max, basicMax, rate, cap, set }) {
  const fields = Math.max(...fieldOf) + 1;
  const on = set.use > 0;
  const { 스트레스: STRESS, 체력: HEALTH, 도덕성: MORALITY, 신앙심: FAITH, 감수성: SENSE, 매력: CHARM, 예술: ART, 요리: COOK } = at;
  const [FIGHTER, MAGIC, SOCIAL, HOUSE] = ['전사평가', '마법평가', '사교평가', '가사평가'].map((r) => at[r]);
  const items = Object.fromEntries(Object.entries(ITEMS).map(([name, item]) => [name, {
    ...item, name,
    /** [위치, 양]. 평가 위치면 평가에 바로 더한다. */
    list: [...Object.entries(item.give ?? {}), ...Object.entries(item.rep ?? {})].map(([k, n]) => [at[k], n]),
  }]));

  const init = (p) => {
    const size = at.가사평가 + 1;
    p.own = new Float64Array(REP);
    p.extra = new Float64Array(REP);
    p.gear = new Float64Array(size);
    p.direct = new Float64Array(fields);
    p.minus = new Float64Array(fields);
    p.trained = new Float64Array(fields);
    p.gained = new Float64Array(fields);
    Object.assign(p, {
      items: {}, worn: {}, month: 1, age: 10, bounty: 0, masters: MASTERS.map(() => 0), masterAt: MASTERS.map(() => -99), guardian: '감수성', zodiac: '게자리', charm: 0, cal: calendarOf(7), days: {}, peddler: 0, offer: false,
      chests: CHESTS.map(() => false), dragon: false, spirit: 0, egg: 0, raids: 0, trips: 0, summer: false, winter: false,
      wins: CONTESTS.map(() => 0), works: 0, work: 0, stamp: 0, last: {},
    });
  };
  /** 태어난 날. 별자리의 능력치로 시작하고, 달력과 수호신도 정해진다. extra는 별자리의 값에 더하는 보정 */
  const born = (p, zodiac, birthMonth, extra) => {
    const sign = ZODIACS.find((z) => z.name === zodiac);
    Object.assign(p, { zodiac, guardian: sign.guardian, cal: calendarOf(birthMonth) });
    life.init(p);
    for (const [name, i] of Object.entries(at)) if (i < REP) p.own[i] = clamp((sign.start[name] ?? 0) + extra(name), 0, max[i]);
    p.charm = p.own[CHARM];
    refresh(p);
  };
  /** 아이템·이벤트로 얻은 평가. 정해진 상한까지만 센다. */
  const bonusOf = (n) => Math.min(set.bonusCap, n);
  /** 자기 능력치에 이벤트와 아이템을 더해 지금 값과 평가를 다시 계산한다. */
  const refresh = (p) => {
    const { v, own, extra, gear } = p;
    p.stamp++;
    p.trained.fill(0);
    const { gained } = p;
    gained.fill(0);
    for (let i = 0; i < REP; i++) {
      const more = extra[i] + gear[i];
      v[i] = more ? clamp(own[i] + more, 0, 999) : own[i];
      const f = fieldOf[i];
      if (f < 0) continue;
      p.trained[f] += own[i] * rate;
      gained[f] += more * rate;
    }
    for (let f = 0; f < fields; f++) {
      gained[f] += p.direct[f] + gear[REP + f];
      p.trained[f] = Math.min(p.trained[f], cap);
      v[REP + f] = Math.max(0, p.trained[f] + bonusOf(gained[f]) - p.minus[f]);
    }
  };
  /** 달라지는 양의 목록을 지금 상태에 더하면 값마다 실제로 얼마나 달라지는지. 평가도 함께 계산한다. */
  const raw = new Float64Array(fields);
  const deltas = (p, list) => {
    const out = [];
    raw.fill(0);
    let rated = false;
    for (let k = 0; k < list.length; k++) {
      const i = list[k][0];
      const n = list[k][1];
      const f = i >= REP ? i - REP : fieldOf[i];
      if (f >= 0) { raw[f] += i >= REP ? n : n * rate; rated = true; }
      if (i < REP) out.push([i, clamp(p.v[i] + n, 0, 999) - p.v[i]]);
    }
    if (rated) for (let f = 0; f < fields; f++) if (raw[f]) out.push([REP + f, bonusOf(p.gained[f] + raw[f]) - bonusOf(p.gained[f])]);
    return out;
  };
  /** 이벤트로 오래 남는 변화. 기술은 행동의 상한 100을 넘을 수 있다. */
  const change = (p, list) => {
    for (const [i, n] of list) {
      if (i >= REP) p.direct[i - REP] += n;
      else if (fieldOf[i] >= 0) p.extra[i] += n;
      else p.own[i] = clamp(p.own[i] + n, 0, basicMax);
    }
  };

  const life = createLife({ at, REP, set, change, refresh });
  const battle = createBattle({ at, set });

  // ── 아이템 ──
  const have = (p, name) => p.items[name] ?? 0;
  const limit = (item) => item.max ?? (item.kind === '소지' ? set.stack : 1);
  const regear = (p) => {
    p.gear.fill(0);
    for (const name in p.items) {
      const item = items[name];
      const n = WEAR.includes(item.kind) ? (p.worn[item.kind] === name ? 1 : 0) : p.items[name];
      if (n) for (const [i, x] of item.list) p.gear[i] += x * n;
    }
    refresh(p);
  };
  const canHold = (p, name) => have(p, name) < limit(items[name]);
  const gain = (p, name) => {
    const item = items[name];
    // 우유는 얻는 대로 마신다.
    if (name === '고대의 우유') { p.weight -= 1; p.note?.('우유'); return; }
    if (!canHold(p, name)) return;
    p.items[name] = have(p, name) + 1;
    for (const [k, n] of Object.entries(item.once ?? {})) p.own[at[k]] = clamp(p.own[at[k]] + n, 0, basicMax);
    regear(p);
  };
  /** 이 아이템을 얻으면 달라지는 양. 입는 것은 지금 입은 것과 바꾼 차이다. */
  const itemList = (p, item) => {
    if (!WEAR.includes(item.kind)) return item.list;
    const now = p.worn[item.kind];
    return now ? [...item.list, ...items[now].list.map(([i, n]) => [i, -n])] : item.list;
  };
  const oldEnough = (p, item) => p.age >= (item.age ?? 0) && (item.kind !== '의상' || LOOSE.has(item.name) || !life.fat(p));
  /** 몸에 맞지 않게 된 옷은 벗는다. */
  const undress = (p) => { const name = p.worn.의상; if (name && !oldEnough(p, items[name])) { delete p.worn.의상; regear(p); p.note?.('옷'); } };
  /** 가진 것 가운데 가장 나은 것을 입는다. */
  const dress = (p, value) => {
    undress(p);
    for (const kind of WEAR) {
      for (const name in p.items) {
        const item = items[name];
        if (item.kind !== kind || p.worn[kind] === name || !oldEnough(p, item)) continue;
        if (value(deltas(p, itemList(p, item))) > 1e-9) { p.worn[kind] = name; regear(p); }
      }
      const now = p.worn[kind];
      if (now && value(deltas(p, items[now].list.map(([i, n]) => [i, -n]))) > 1e-9) { delete p.worn[kind]; regear(p); }
    }
  };
  /** 총 인맥 100마다 상점 가격과 교육비가 내린다. */
  const discount = (p) => (on ? 1 - Math.min(50, Math.floor(p.tiesTotal() / 100) * set.discount) / 100 : 1);
  const birthdaysLeft = (p) => Math.max(0, 7 - Math.floor((p.month - 1) / 11));
  const peddlerList = (p, item) => {
    if (item.name === '비너스의 목걸이') { const n = birthdaysLeft(p) * (p.age + 18) / 2; return [1, [[at.기품, n + 20], [CHARM, n + 20], [SENSE, n]]]; }
    if (item.name === '유니콘의 뿔피리') return [reach(p, 0), [[SENSE, 50]]];
    if (item.name === '정령의 반지') return [reach(p, 3), [[at.기품, 50], [SENSE, 100]]];
    if (item.name === '악마의 펜던트') return [reach(p, 3), [[MORALITY, -p.v[MORALITY]], [at.기품, 100], [CHARM, 100], [at.마력, 10]]];
    return [oldEnough(p, item) ? 1 : 0, itemList(p, item)];
  };
  /** 행상인은 소지금이 처음 1,000·2,000·5,000G에 닿을 때 한 번씩 온다. 이번 달에 왔으면 true */
  const peddlerComes = (p) => {
    if (p.peddler >= PEDDLER_AT.length || p.gold < PEDDLER_AT[p.peddler]) return false;
    p.peddler++;
    return true;
  };
  const shopping = (p, value) => {
    const off = discount(p);
    if (peddlerComes(p)) {
      let pick = null;
      let most = 1e-9;
      for (const item of Object.values(items)) {
        if (!item.peddler || p.gold < item.price || have(p, item.name)) continue;
        const [chance, list] = peddlerList(p, item);
        const n = chance * value(deltas(p, list));
        if (n > most) [pick, most] = [item, n];
      }
      if (pick) { p.gold -= pick.price; gain(p, pick.name); }
    }
    for (let n = 0; n < 2; n++) {
      let pick = null;
      let most = 1e-9;
      for (const name of shop) {
        const item = items[name];
        if (have(p, name) >= limit(item) || !oldEnough(p, item)) continue;
        const cost = item.price * off;
        if (p.gold < cost + set.reserve) continue;
        const worth = value(deltas(p, itemList(p, item)));
        if (worth > most) [pick, most] = [item, worth];
      }
      if (!pick) break;
      p.gold -= pick.price * off;
      gain(p, pick.name);
      if (WEAR.includes(pick.kind)) { p.worn[pick.kind] = pick.name; regear(p); }
    }
    dress(p, value);
  };

  // ── 전투와 무사수행 ──
  /** 길에서 만난 몬스터를 피하거나 이기고 목적지까지 갈 확률 */
  const reach = (p, region) => battle.passOdds(p, region);
  const better = (p) => (p.v[FIGHTER] >= p.v[MAGIC] ? FIGHTER : MAGIC);

  /** 같은 목적의 특별한 만남은 한 해에 정해진 횟수까지만 있다. */
  const left = (p, kind) => (p.last[kind] ?? 0) < set.yearly * Math.ceil(p.month / 11);
  /** 지금 떠날 수 있는 무사수행. {kind, chance, list: 성공하면 달라지는 양(기댓값), gold}. all이면 승률이 낮은 것과 모든 지역의 사냥까지 보여 준다. */
  const tripOptions = (p, all = false) => {
    if (!on) return [];
    const { v } = p;
    const out = [];
    const put = (kind, region, chance, list, gold = 0, more = {}) => { if (all || chance >= set.dare / 100) out.push({ kind, region, chance, list, gold, ...more }); };
    if (p.bounty < BOUNTIES.length) {
      const b = BOUNTIES[p.bounty];
      put('현상범', b.region, reach(p, b.region) * battle.bossOdds(p, b.name), [[better(p), mid(b.rep)]], b.gold, { name: b.name });
    }
    for (let r = 0; r < 4; r++) {
      const list = [[at.업보, 3 * HUNTS]];
      let gold = 0;
      const share = HUNTS / MONSTERS[r].length;
      for (const { loot, gold: purse } of MONSTERS[r]) {
        if (purse) gold += share * mid(purse);
        if (!loot || !canHold(p, loot[0])) continue;
        const [name, odds] = loot;
        if (items[name].kind === '소지') for (const [i, n] of items[name].list) list.push([i, n * odds * share]);
        if (name === '인어의 눈물') list.push([SENSE, 20 * odds * share], [CHARM, 50 * odds * share]);
      }
      put('사냥', r, battle.huntOdds(p, r), list, gold);
    }
    CHESTS.forEach(([region, name], i) => {
      if (p.chests[i]) return;
      if (typeof name === 'number') put('보물상자', region, reach(p, region), [], name, { index: i, name: '금화' });
      else if (have(p, name) < limit(items[name])) put('보물상자', region, reach(p, region), itemList(p, items[name]), 0, { index: i, name });
    });
    FAIRIES.forEach((f, i) => {
      if (v[SENSE] >= f.sense && left(p, '요정')) put('요정', f.region, reach(p, f.region), [[at[f.skill], mid(f.gain)], [STRESS, -v[STRESS]], ...(f.skill === '예술' ? [[HEALTH, -4]] : [])], 0, { index: i, name: f.skill });
    });
    if (left(p, '엘프의 영목') && v[SENSE] >= 200 && v[at.전투기술] >= 5 && !WEAR.some((k) => p.worn[k] && items[p.worn[k]].iron)) put('엘프의 영목', 0, 1, [[at.전투기술, -5], [at.마력, 5], [at.항마력, 5], [at.마법기술, 5]]);
    if (have(p, '유니콘의 뿔피리')) put('유니콘', 0, reach(p, 0), [[SENSE, 50]]);
    if (have(p, '정령의 반지')) put('오아시스', 3, reach(p, 3), [[at.기품, 50], [SENSE, 100]], 2000);
    if (have(p, '악마의 펜던트')) put('악마의 동굴', 3, reach(p, 3), [[MORALITY, -v[MORALITY]], [at.기품, 100], [CHARM, 100], [at.마력, 10]]);
    if (!p.dragon && p.age >= 15 && v[CHARM] >= 100) put('드래곤 유스', 3, reach(p, 3) * battle.bossOdds(p, '드래곤 유스'), itemList(p, items['용의 레오타드']), 200);
    if (!have(p, '무신의 검')) put('제단', 2, reach(p, 2) * battle.bossOdds(p, '무신'), [...itemList(p, items['무신의 검']), [at[p.guardian], 100]]);
    if (p.raids < 9) put('행인 습격', 0, battle.raidOdds(p), [[at.업보, 20], [MORALITY, -15], [FAITH, -10]], PASSERS.reduce((sum, f) => sum + mid(f.gold), 0) / PASSERS.length, { always: true });
    if (!left(p, '마왕')) return out;
    if (v[FAITH] >= 20) for (const s of DEVIL_STATS) put('마왕', 3, reach(p, 3), [[at[s], set.devil], [FAITH, -10], [at.업보, 25]], 0, { stat: s });
    else put('마왕', 3, reach(p, 3), [[at.업보, 50]]);
    return out;
  };
  /** 돈의 가치. 넉넉하면 세지 않는다. 300G가 행동 한 번어치다. */
  const worthOf = (p, option, value) => (option.always ? 1 : option.chance) * value(deltas(p, option.list)) + option.chance * (p.gold < set.rich ? option.gold / 300 : 0);
  /** 가장 나은 무사수행과 그 가치 */
  const bestTrip = (p, value) => {
    let [pick, most] = [null, -Infinity];
    for (const o of tripOptions(p)) { const n = worthOf(p, o, value); if (n > most) [pick, most] = [o, n]; }
    return [pick, most];
  };
  /** 뚜렷한 목표가 없는 플레이어가 고르는 무사수행. 손해가 아닌 목적 가운데 아무거나 하나 */
  const anyTrip = (p, value) => {
    const open = tripOptions(p).filter((o) => worthOf(p, o, value) > 0);
    return open.length ? open[Math.floor(p.rand() * open.length)] : null;
  };
  const roll = (p, [a, b]) => a + p.rand() * (b - a);
  /** 무사수행을 다녀온다. 스트레스는 쌓이지 않는다. 목적을 이루면 true */
  const travel = (p, o) => {
    p.trips++;
    // 습격은 지더라도 공격하기로 한 순간 업보가 쌓인다.
    if (o.always) { p.raids++; change(p, o.list); regear(p); }
    // 길에서 만난 상대나 노리던 상대에게 지면 큐브가 집으로 데려온다.
    let spoils = [];
    if (o.kind === '사냥') spoils = battle.hunt(p, o.region);
    else if (o.kind === '행인 습격') spoils = [battle.raid(p)];
    else if (!battle.pass(p, o.region)) spoils = [{ win: false }];
    else if (o.kind === '현상범') spoils = [battle.boss(p, o.name)];
    else if (o.kind === '제단') spoils = [battle.boss(p, '무신')];
    else if (o.kind === '드래곤 유스') spoils = [battle.boss(p, '드래곤 유스')];
    for (const r of spoils) {
      p.gold += r.gold ?? 0;
      if (o.kind === '사냥' && r.how === '쓰러뜨림') change(p, [[at.업보, 3]]);
      if (r.loot) gain(p, r.loot);
    }
    if (spoils.some((r) => !r.win)) { regear(p); p.cube += 1; return false; }
    if (o.kind !== '사냥' && o.kind !== '행인 습격') p.gold += o.gold;
    if (o.region >= 2 && have(p, '고양이의 눈')) { delete p.items['고양이의 눈']; p.weight -= 1; p.note?.('캣시'); }
    p.last[o.kind] = (p.last[o.kind] ?? 0) + 1;
    switch (o.kind) {
      case '현상범': {
        const b = BOUNTIES[p.bounty++];
        change(p, [[better(p), roll(p, b.rep)]]);
        gain(p, b.item);
        break;
      }
      case '사냥':
        break;
      case '보물상자': p.chests[o.index] = true; if (!o.gold) gain(p, CHESTS[o.index][1]); break;
      case '요정': { const f = FAIRIES[o.index]; change(p, [[at[f.skill], roll(p, f.gain)], [STRESS, -p.own[STRESS]], ...o.list.slice(2)]); break; }
      case '유니콘': delete p.items['유니콘의 뿔피리']; change(p, o.list); break;
      case '오아시스': delete p.items['정령의 반지']; change(p, [[at.기품, 50]]); p.gold -= o.gold; p.spirit = p.month + 11; break;
      case '악마의 동굴': delete p.items['악마의 펜던트']; change(p, [[MORALITY, -p.own[MORALITY]], ...o.list.slice(1)]); break;
      case '드래곤 유스': p.dragon = true; gain(p, '용의 레오타드'); break;
      case '제단': gain(p, '무신의 검'); change(p, [[at[p.guardian], 100]]); break;
      case '행인 습격': break;
      default: change(p, o.list);
    }
    regear(p);
    return true;
  };

  // ── 수확제 ──
  /** a × 난수 + b × 난수가 기준을 넘을 확률. 난수는 각각 0.7~1.3이다. */
  const contestChance = (line, a, b = 0) => {
    const [A, B] = a > b ? [0.6 * a, 0.6 * b] : [0.6 * b, 0.6 * a];
    const t = line - 0.7 * (a + b);
    if (t < 0) return 1;
    if (B < 1e-9) return A < 1e-9 ? 0 : clamp(1 - t / A, 0, 1);
    const sq = (n) => (n > 0 ? n * n : 0);
    return clamp(1 - (sq(t) - sq(t - A) - sq(t - B) + sq(t - A - B)) / (2 * A * B), 0, 1);
  };
  /** 미술 교육 4번마다 100G를 내고 그때의 예술로 작품을 남긴다. 가장 잘된 작품을 해마다 낼 수 있다. */
  const paint = (p, lessons) => {
    if (Math.floor(lessons / 4) <= p.works || p.gold < 100) return;
    p.note?.('그림');
    p.works = Math.floor(lessons / 4);
    p.gold -= 100;
    p.work = Math.max(p.work, Math.min(100, p.v[ART]));
  };
  const minister = (p) => p.ties[3];
  /** 지금 입을 수 있는 드레스가 있는지 */
  const hasDress = (p) => Object.keys(p.items).some((n) => items[n].kind === '의상' && oldEnough(p, items[n]));
  const contestOf = (p, i) => {
    const { v } = p;
    if (i === 0) return { chance: battle.cupOdds(p), list: [[better(p), set.fightRep], [at.기품, set.grace]], gold: set.prize, item: '은사의 검' };
    if (i === 1) return { chance: contestChance(set.cookLine, (v[COOK] * v[SENSE]) / 100), list: [[HOUSE, set.cookRep], [at.기품, set.grace], [SENSE, 100]], gold: set.prize };
    if (i === 2) return {
      chance: hasDress(p) ? contestChance(set.danceLine - minister(p), v[CHARM], v[ART]) : 0,
      list: [[SOCIAL, set.danceRep], [at.기품, set.grace + 25]], gold: set.prize, item: '귀부인의 반지',
    };
    return { chance: p.works ? clamp((p.work - set.artLine + 20) / 20, 0, 1) : 0, list: [[SOCIAL, set.artRep], [at.기품, set.grace], [ART, 50]], gold: set.artPrize, item: '명장의 붓' };
  };
  const harvest = (p, value) => {
    // 드레스가 없어 댄스대회에 못 나가면 목면 드레스를 마련한다.
    if (!hasDress(p) && canHold(p, '목면 드레스') && p.gold >= 500 + set.reserve
      && value(deltas(p, [[SOCIAL, set.danceRep], [at.기품, set.grace + 25]])) > 1) { p.gold -= 500 * discount(p); gain(p, '목면 드레스'); }
    let [pick, most, index] = [null, 1e-9, -1];
    CONTESTS.forEach((_, i) => {
      const c = contestOf(p, i);
      const n = worthOf(p, c, value);
      if (n > most) [pick, most, index] = [c, n, i];
    });
    if (pick) compete(p, index);
  };
  /** 대회에 나간다. 우승했는지와 무술대회에서 이긴 경기 수 */
  const compete = (p, index) => {
    const pick = contestOf(p, index);
    let rounds = 0;
    if (index === 0) {
      // 16강부터 네 번. 이길 때마다 높은 쪽 평가만큼 상금을 받고, 판정승이면 받지 못한다.
      for (const r of battle.cup(p)) {
        if (!r.win) return { won: false, rounds };
        if (r.how !== '판정') p.gold += Math.min(set.fightPrize, p.v[better(p)]);
        rounds++;
      }
    } else if (p.rand() >= pick.chance) return { won: false, rounds };
    p.wins[index]++;
    p.gold += pick.gold;
    if (index === 1) { change(p, pick.list.slice(0, 2)); p.egg = p.month + 1; }
    else change(p, [pick.list[0], [at.기품, set.grace]]);
    if (pick.item) gain(p, pick.item);
    regear(p);
    return { won: true, rounds };
  };

  // ── 달마다 ──
  const seasonal = (p, key, buys) => {
    if (p[key]) return;
    const cost = SEASON_PRICE[key];
    if (buys && p.gold >= cost) { p.gold -= cost; p[key] = true; }
    else { p.own[HEALTH] *= 2 / 3; p.note?.(key === 'summer' ? '폭염' : '한파'); }
  };
  /** 달이 시작할 때. value는 달라지는 양의 목록이 이 플레이어에게 얼마나 좋은지다. */
  const begin = (p, month, value, done, care) => {
    p.month = month;
    p.age = 10 + Math.floor((month - 1) / 11);
    const place = month % 11;
    const { cal } = p;
    open(p, { birthday: place === cal.birthday && month > 1, summer: place === cal.summer, winter: place === cal.winter, newYear: place === cal.newYear, father: place === cal.father }, done, true);
    if (p.away) return;
    life.routine(p, value, care);
    if (on) shopping(p, value);
  };
  /** 달이 시작할 때 저절로 일어나는 일. today는 이달에 있는 날들, done은 스승이 보는 성공 횟수, buys는 계절 옷을 알아서 사는지 */
  const open = (p, today, done, buys) => {
    const { month } = p;
    // 수확제가 열리는 달은 세지 않으므로 몸과 상태를 다시 판정하지 않는다.
    if (!today.festival) life.open(p);
    undress(p);
    if (today.birthday && !p.away) {
      change(p, [[CHARM, p.charm]]);
      if (p.gold >= 50) { p.gold -= 50; change(p, [[STRESS, -20]]); life.father(p, 5); p.note?.('생일'); }
      if (have(p, '비너스의 목걸이')) { change(p, [[at.기품, p.age], [CHARM, p.age], [SENSE, p.age]]); p.note?.('목걸이'); }
    }
    if (!on) { refresh(p); return; }
    if (today.summer) seasonal(p, 'summer', buys);
    if (today.winter) seasonal(p, 'winter', buys);
    if (today.newYear) { p.gold += set.grant; p.note?.('하사금'); }
    if (today.father && !p.away && p.father >= 60 && p.allowance && !p.items['아버지의 지팡이'] && !p.items['아버지의 소드'] && !p.items['아버지의 드레스']) {
      const top = Math.max(p.v[FIGHTER], p.v[MAGIC], p.v[SOCIAL], p.v[HOUSE]);
      gain(p, p.v[FIGHTER] === top ? '아버지의 소드' : p.v[MAGIC] === top ? '아버지의 지팡이' : '아버지의 드레스');
      life.father(p, 5);
      p.note?.('아버지');
    }
    if (p.spirit && month >= p.spirit) { p.spirit = 0; p.gold += 2000; change(p, [[SENSE, 100]]); p.note?.('정령'); }
    if (p.egg && month >= p.egg) { p.egg = 0; change(p, [[SENSE, 100]]); p.note?.('알'); }
    refresh(p);
    if (p.v[SENSE] >= 300 && !have(p, '요정의 드레스')) { gain(p, '요정의 드레스'); p.note?.('요정'); }
    MASTERS.forEach(({ name, count, rating, trips, visits }, i) => {
      const next = visits[p.masters[i]];
      if (!next || month - p.masterAt[i] < 11 || done[count] + (trips ? p.trips : 0) < next[0] || p.v[at[rating]] < next[1]) return;
      const gift = typeof next[2] === 'string';
      if (gift && done[count] < SWORD_DRILLS) return;
      p.masters[i]++;
      p.masterAt[i] = month;
      if (gift) gain(p, next[2]);
      else change(p, Object.entries(next[2]).map(([k, n]) => [at[k], n]));
      p.note?.(name);
      refresh(p);
    });
    refresh(p);
  };
  /** 달이 끝날 때 */
  const end = (p, value, lessons) => {
    if (on) paint(p, lessons);
    life.close(p);
    if (on && p.month % 11 === p.cal.harvest) harvest(p, value);
    // 엔딩은 마지막 달에 입고 있는 것으로 판정한다.
    if (on && p.month === set.months) dress(p, value);
  };
  /** 어떻게 쉴지 고른다. 인어의 눈물이 쓸모 있으면 바다로 간다. */
  const bestRest = (p, value, condition, relief) =>
    (have(p, '인어의 눈물') && p.gold >= 100 && life.stateOf(condition) === 'well' && value([[SENSE, 20], [CHARM, 50]]) > 1e-9 ? 'sea' : life.bestRest(p, value, condition, relief));
  /** 쉴 때. 인어의 눈물을 가지고 바다에 가면 인어를 만난다. */
  const rest = (p, kind, relief) => {
    life.rest(p, kind, relief);
    if (kind !== 'sea' || !have(p, '인어의 눈물')) return;
    delete p.items['인어의 눈물'];
    p.note?.('인어');
    change(p, [[SENSE, 20], [CHARM, 50]]);
    regear(p);
  };
  return { on, life, battle, born, init, refresh, regear, deltas, begin, open, end, rest, bestRest, bestTrip, anyTrip, tripOptions, travel, contestOf, compete, paint, peddlerComes, canHold, hasDress, undress, oldEnough: (p, name) => oldEnough(p, items[name]), discount, gain };
}
