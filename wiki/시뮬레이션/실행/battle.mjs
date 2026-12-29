// 턴제 전투. 식과 상대의 능력치는 '전투와 몬스터', '수확제 출전자', '드래곤 유스와의 대결', '제단의 전투' 문서를 따른다.
// 자료에 없어 정한 값(현상범의 능력치, 마법 한 번에 드는 마법력, 딸의 일격 확률)은 '규칙/전투 계산' 문서에 적었다.

/** 이름, 체력, 마법력, 전의, 전투기술, 공격력, 방어력, 마법기술, 마력, 항마력, 일격(%), 돈, 아이템, 대화 조건. 두 수는 최소와 최대다. */
const foe = (name, hp, mp, morale, skill, attack, guard, craft, power, ward, crit, gold = 0, loot = null, talk = null) =>
  ({ name, hp, mp, morale, skill, attack, guard, craft, power, ward, crit, gold, loot, talk });

const amoeba = foe('아메바', [20, 100], 0, 100, [25, 45], 30, 18, 0, 0, 0, 30, 0, null, ['감수성', 200]);
const modoki = foe('드래곤 모도키', [280, 400], 0, 30, [40, 55], [50, 65], 60, 0, 0, 0, 25, 0, ['요정의 꿀', 0.1], ['감수성', 600]);
const kidnapper = foe('유괴범', [60, 120], 0, 30, 35, [40, 65], 28, 0, 0, [10, 15], 0, [10, 150], null, ['지능', 200]);
/** 지역의 순번 → 몬스터 */
export const MONSTERS = [
  [
    amoeba,
    foe('졸겔 만티스', [45, 120], 0, [40, 50], [40, 55], 50, 8, 0, 0, 0, 15, 0, null, ['감수성', 200]),
    modoki,
    foe('배트맨', [100, 240], 0, [90, 300], [45, 60], [45, 60], 30, 0, 0, [0, 15], 5, [1, 50], null, ['감수성', 200]),
    foe('맨 이터', [85, 125], 0, 125, [25, 40], 70, 65, 0, 0, 0, 0, 0, null, ['감수성', 600]),
    foe('산고양이', [55, 120], 0, [40, 60], [40, 50], 40, 25, 0, 0, 20, 30, [1, 15], ['고양이의 눈', 0.1], ['감수성', 200]),
    foe('렛치 콘돌', [20, 90], 0, [5, 30], [20, 55], [35, 65], 20, 0, 0, [1, 10], 25, 0, null, ['감수성', 200]),
  ],
  [
    amoeba,
    foe('스네이키', [95, 150], [35, 40], 30, [40, 50], 45, 20, [30, 35], 40, 25, 30, [1, 50], null, ['감수성', 200]),
    modoki,
    foe('트롤', [90, 200], 0, 50, [40, 55], [60, 70], 50, 0, 0, [30, 35], 50, [120, 200], null, ['감수성', 200]),
    kidnapper,
    foe('피쉬맨', [150, 220], 0, 100, 60, [45, 50], 35, 0, 0, 0, 10, [10, 80], ['인어의 눈물', 0.2], ['신앙심', 300]),
    foe('페치피쉬', [60, 120], [1, 20], 45, [30, 40], [45, 50], 55, 0, 0, [45, 60], 15, [45, 125], ['칠흑의 비늘', 0.2], ['신앙심', 400]),
  ],
  [
    amoeba,
    foe('아이스 볼', [30, 50], [25, 35], 100, 45, 30, 10, 45, 45, 80, 0, 0, ['얼음의 조각', 0.15], ['감수성', 200]),
    foe('늑대', [60, 120], 0, [25, 60], [55, 65], [55, 80], 18, 0, 0, [30, 50], 20, 0, null, ['감수성', 200]),
    foe('은색 늑대', [180, 220], 0, 70, [75, 85], 75, 45, 0, 0, [75, 80], 25, 0, ['은색 모피', 0.3], ['기품', 220]),
    foe('스노우 오크', [80, 200], 0, [40, 100], [30, 55], [55, 65], 40, 0, 0, [0, 5], 5, [1, 25], null, ['감수성', 200]),
    kidnapper,
  ],
  [
    foe('거대전갈', [100, 185], 0, [80, 200], [35, 55], 50, 45, 0, 0, 0, 10, 0, null, ['감수성', 350]),
    modoki,
    foe('고블린', [180, 260], 0, [40, 50], [35, 50], [50, 65], 20, 0, 0, 15, 5, [10, 99], null, ['감수성', 200]),
    foe('자이언트 크로', [245, 300], 0, [40, 60], [50, 55], [55, 60], 35, 0, 0, [20, 25], 10, 0, ['고대의 우유', 0.1], ['감수성', 200]),
    foe('드래곤', [250, 500], [120, 150], 150, [80, 90], 85, 75, 45, [40, 50], 50, 10, [1, 500], ['드래곤의 이빨', 0.05], ['기품', 300]),
    foe('해골', [199, 250], 0, 200, [75, 80], [70, 80], 45, 0, 0, [38, 48], 15, [250, 500], ['철제 장검', 0.1], ['신앙심', 600]),
    foe('헬파이어', [60, 80], [320, 450], [55, 65], [55, 60], [55, 60], 55, [40, 50], 50, 80, 0, [200, 250], ['요정의 꿀', 0.05], ['신앙심', 400]),
    foe('악마', [260, 370], [500, 800], 50, [45, 50], [40, 60], 65, [60, 65], [60, 65], 60, 15, [250, 400], ['악마의 드레스', 0.05], ['신앙심', 10]),
  ],
];
/** 특별한 상대. 현상범의 능력치는 자료에 없어 그 지역의 강한 몬스터에 견주어 정했다. */
export const BOSSES = {
  버나자드: foe('버나자드', 220, 0, 200, 55, 55, 35, 0, 0, 15, 10),
  바니스타: foe('바니스타', 280, 0, 250, 65, 68, 45, 0, 0, 30, 10),
  카스티유: foe('카스티유', 350, 120, 300, 78, 80, 55, 50, 50, 45, 10),
  '드래곤 유스': foe('드래곤 유스', 245, 69, 200, 64, 48, 45, 38, 27, 45, 5),
  무신: foe('무신', 780, 0, 999, 120, 120, 80, 0, 0, 65, 0),
};
export const PASSERS = [
  foe('경비병', [240, 350], 0, 200, [55, 65], [50, 60], 45, 0, 0, 5, 10, [50, 100]),
  foe('여행자', [240, 300], 0, 100, 45, 30, 40, 0, 0, 15, 0, [150, 250]),
  foe('마을처녀', [40, 120], 0, 40, 30, 30, 10, 0, 0, 25, 0, [20, 50]),
  foe('젊은이', [90, 250], 0, [100, 150], 40, 45, 25, 0, 0, 5, 0, [20, 100]),
  foe('상인', [75, 190], 0, 50, 40, 40, 40, 0, 0, 5, 0, [500, 1500], ['찻잔', 0.25]),
  foe('노인', [40, 150], 0, 55, 40, 30, 15, 30, 0, 30, 10, [50, 100]),
  foe('나무꾼', [350, 400], 0, [300, 400], [55, 65], 75, 30, 0, 0, 0, 0, [50, 100]),
  foe('농부', [180, 280], 0, 180, 40, [45, 60], 25, 0, 0, 10, 0, [50, 100]),
  foe('사냥꾼', [200, 250], 0, [140, 200], 80, [55, 65], 35, 0, 0, 40, 15, [50, 100]),
];
/** 무술대회의 정해진 출전자 15명. 전사평가가 낮은 사람부터 적었고, 네 번의 상대도 이 순서로 만난다. */
export const RIVALS = [
  foe('제니퍼 더 퀸', 222, 0, 185, 45, 38, 20, 0, 0, 0, 20),
  foe('타오 랑팽', 148, 80, 128, 78, 35, 18, 60, 25, 22, 45),
  foe('미아', 185, 0, 150, 67, 45, 24, 0, 0, 24, 20),
  foe('찬 크론', 298, 0, 250, 80, 60, 5, 70, 0, 5, 15),
  foe('카타나 테라', 180, 0, 170, 82, 45, 23, 0, 0, 40, 35),
  foe('프랑소와 모레', 110, 0, 60, 50, 45, 55, 0, 0, 30, 20),
  foe('칼 폭스', 225, 0, 200, 85, 45, 28, 40, 0, 18, 30),
  foe('반반 비자로', 611, 0, 280, 48, 80, 30, 0, 0, 0, 10),
  foe('돈 레오 조나단', 480, 0, 400, 65, 75, 25, 0, 0, 15, 15),
  foe('홀스트 하임맨', 245, 0, 230, 67, 58, 41, 0, 0, 10, 0),
  foe('살렘 라셀', 298, 355, 240, 70, 70, 38, 77, 80, 32, 0),
  foe('담담', 300, 150, 250, 55, 60, 70, 45, 70, 29, 0),
  foe('나타샤 드립시코바', 395, 0, 380, 88, 70, 45, 0, 0, 3, 0),
  foe('올 레후톨', 328, 0, 300, 90, 75, 46, 0, 0, 25, 30),
  foe('머슬 할바르', 820, 0, 780, 75, 89, 60, 0, 0, 0, 0),
];
/** 숨어서 피할 때 안정적인 지능 */
const HIDE = [150, 225, 300, 300];
/** 무사수행에서 한 상대와 싸우는 가장 긴 턴. 넘으면 물러난 것으로 친다. */
const LONG = 60;
/** 사냥 한 번에 싸우는 횟수 */
export const HUNTS = 3;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const KEYS = ['hp', 'mp', 'morale', 'skill', 'attack', 'guard', 'craft', 'power', 'ward', 'gold'];

/** set: foe(상대의 체력·공격력 배율), cast(마법 한 번에 드는 마법력), crit(딸의 일격 확률) */
export function createBattle({ at, set }) {
  const { 체력: HEALTH, 근력: MUSCLE, 공격력: ATTACK } = at;
  /** 상대의 능력치를 정한다. rand가 없으면 가운데 값 */
  const make = (f, rand) => {
    const out = { name: f.name, crit: f.crit / 100 };
    for (const k of KEYS) out[k] = Array.isArray(f[k]) ? f[k][0] + (rand ? rand() : 0.5) * (f[k][1] - f[k][0]) : f[k];
    out.hp *= set.foe;
    out.attack *= set.foe;
    out.power *= set.foe;
    return out;
  };
  const middle = new Map();
  const typical = (f) => { if (!middle.has(f)) middle.set(f, make(f)); return middle.get(f); };
  /** 싸우는 딸. 행동으로 기른 공격력과 근력 보정은 합해서 100까지, 무기는 그 위에 더한다. */
  const heroine = (p) => {
    const { v } = p;
    const arms = p.gear[ATTACK];
    return {
      name: '딸', mine: true, hp: v[HEALTH], mp: v[at.마법평가], morale: Math.max(v[at.전사평가], v[at.마법평가]), skill: v[at.전투기술],
      attack: Math.min(100, v[ATTACK] - arms + v[MUSCLE] / 10) + arms, guard: v[at.방어력], craft: v[at.마법기술], power: v[at.마력], ward: v[at.항마력], crit: set.crit / 100,
    };
  };
  const hitOf = (a, gap) => clamp(a.mine ? 0.6 + gap * 0.03 : 0.4 + gap * 0.01, 0.05, 0.95);
  /** 한 번 공격할 때의 기댓값이 더 큰 쪽을 고른다. */
  const blade = (a, b) => ({ magic: false, hit: hitOf(a, a.skill - b.skill), from: a.attack, off: b.guard });
  const spell = (a, b) => ({ magic: true, hit: hitOf(a, a.craft - b.craft), from: a.power, off: b.ward });
  const size = (w) => w.hit * Math.max(1, w.from - w.off);
  const canCast = (a) => a.power > 0 && a.mp >= set.cast;

  /** 한 번 싸운다. limit 턴이 지나면 판정으로 가린다. 전의도 받은 피해만큼 준다. */
  const fight = (me, foe, rand, limit = LONG, judged = false) => {
    const log = [];
    const strike = (a, b) => {
      const [x, y] = [blade(a, b), spell(a, b)];
      const w = canCast(a) && size(y) > size(x) ? y : x;
      if (w.magic) a.mp -= set.cast;
      if (rand() >= w.hit) { log.push([a.mine ? 1 : 0, w.magic ? 1 : 0, 0, 0]); return; }
      const big = rand() < a.crit;
      const n = Math.max(1, Math.round(w.from * (0.8 + rand() * 0.4) - w.off)) * (big ? 3 : 1);
      b.hp -= n;
      b.morale -= n;
      log.push([a.mine ? 1 : 0, w.magic ? 1 : 0, n, big ? 1 : 0]);
    };
    const end = (win, how) => ({ foe: foe.name, win, how, log, hp: Math.max(0, me.hp) });
    for (let turn = 0; turn < limit; turn++) {
      strike(me, foe);
      if (foe.hp <= 0) return end(true, '쓰러뜨림');
      if (foe.morale <= 0) return end(true, '달아남');
      strike(foe, me);
      if (me.hp <= 0) return end(false, '쓰러짐');
      if (me.morale <= 0) return end(false, '물러남');
    }
    return judged ? end(me.hp > foe.hp, '판정') : end(false, '물러남');
  };

  /** 한 턴에 주는 피해의 평균과 분산 */
  const pace = (a, w) => {
    const d = Math.max(1, w.from - w.off);
    const mean = w.hit * d * (1 + 2 * a.crit);
    return [mean, w.hit * (d * d + (w.from * w.from) / 75) * (1 + 8 * a.crit) - mean * mean];
  };
  const tempo = (a, b) => {
    const [x, y] = [blade(a, b), spell(a, b)];
    const [m, s] = pace(a, x);
    if (!canCast(a) || size(y) <= size(x)) return [m, s];
    const life = Math.max(1, Math.min(b.hp, b.morale));
    const [mm, ss] = pace(a, y);
    // 마법력이 먼저 떨어지면 남은 만큼은 무기로 싸운다.
    const share = Math.min(1, (Math.floor(a.mp / set.cast) * mm) / life);
    return [share * mm + (1 - share) * m, share * ss + (1 - share) * s];
  };
  const curve = (z) => 1 / (1 + Math.exp(-1.7 * z));
  /** 싸우지 않고 어림한 승률 */
  const guess = (me, foe, limit = LONG, judged = false) => {
    const [m, s] = tempo(me, foe);
    const [n, t] = tempo(foe, me);
    const [life, mine] = [Math.max(1, Math.min(foe.hp, foe.morale)), Math.max(1, Math.min(me.hp, me.morale))];
    const [a, b] = [life / m, mine / n];
    const first = curve((b - a + 0.5) / Math.sqrt((life * s) / m ** 3 + (mine * t) / n ** 3 + 0.1));
    if (a <= limit * 0.8 && !judged) return first;
    const inTime = curve((limit - a + 0.5) / Math.sqrt((life * s) / m ** 3 + 0.1));
    if (!judged) return first * inTime;
    // 판정: 정해진 턴 뒤에 남은 체력을 견준다.
    const alive = curve((b - limit) / Math.sqrt((mine * t) / n ** 3 + 0.1));
    const ahead = curve((me.hp - n * limit - (foe.hp - m * limit)) / Math.sqrt(limit * (s + t) + 1));
    return clamp(inTime * first + (1 - inTime) * alive * ahead, 0, 1);
  };

  const talks = (p, f) => f.talk && p.v[at[f.talk[0]]] >= f.talk[1];
  const hides = (p, region) => 0.9 * Math.min(1, p.v[at.지능] / HIDE[region]);
  // 능력치가 그대로면 어림한 값도 그대로다.
  let kept = { p: null, stamp: -1, odds: new Map() };
  const odds = (p, f, limit, judged) => {
    if (kept.p !== p || kept.stamp !== p.stamp) kept = { p, stamp: p.stamp, me: heroine(p), odds: new Map() };
    if (!kept.odds.has(f)) kept.odds.set(f, guess(kept.me, typical(f), limit, judged));
    return kept.odds.get(f);
  };
  const mean = (list, fn) => list.reduce((sum, x) => sum + fn(x), 0) / list.length;
  /** 길에서 만난 몬스터를 지나 목적지까지 갈 확률 */
  const passOdds = (p, region) => mean(MONSTERS[region], (f) => { if (talks(p, f)) return 1; const h = hides(p, region); return h + (1 - h) * odds(p, f); });
  const huntOdds = (p, region) => mean(MONSTERS[region], (f) => odds(p, f)) ** HUNTS;
  const bossOdds = (p, name) => odds(p, BOSSES[name]);
  const raidOdds = (p) => mean(PASSERS, (f) => odds(p, f));
  /** 서로 다른 네 명을 잇달아 이길 확률 */
  const cupOdds = (p) => {
    const ways = [1, 0, 0, 0, 0];
    for (const f of RIVALS) { const w = odds(p, f, 10, true); for (let k = 4; k > 0; k--) ways[k] += ways[k - 1] * w; }
    return ways[4] / 1365;
  };

  const pickOf = (p, list) => list[Math.floor(p.rand() * list.length)];
  const meet = (p, f, me = heroine(p), limit, judged) => {
    const foe = make(f, p.rand);
    const result = { ...fight(me, foe, p.rand, limit, judged), gold: 0, loot: null };
    if (result.how === '쓰러뜨림') {
      result.gold = Math.round(foe.gold);
      if (f.loot && p.rand() < f.loot[1]) result.loot = f.loot[0];
    }
    p.tell?.(result);
    return result;
  };
  /** 목적지로 가는 길. 지나가면 true */
  const pass = (p, region) => {
    const f = pickOf(p, MONSTERS[region]);
    if (talks(p, f)) { p.tell?.({ foe: f.name, win: true, how: '대화', log: [], gold: 0, loot: null }); return true; }
    if (p.rand() < hides(p, region)) { p.tell?.({ foe: f.name, win: true, how: '숨음', log: [], gold: 0, loot: null }); return true; }
    return meet(p, f).win;
  };
  /** 몬스터와 잇달아 싸운다. 사이마다 야영해 체력의 절반을 되찾는다. */
  const hunt = (p, region) => {
    const out = [];
    const me = heroine(p);
    for (let n = 0; n < HUNTS; n++) {
      const r = meet(p, pickOf(p, MONSTERS[region]), { ...me });
      out.push(r);
      if (!r.win) break;
      me.hp = Math.min(p.v[HEALTH], r.hp + p.v[HEALTH] / 2);
    }
    return out;
  };
  /** 무술대회. 네 명을 뽑아 약한 상대부터 만난다. 이긴 경기마다의 결과를 돌려준다. */
  const cup = (p) => {
    const left = RIVALS.map((_, i) => i);
    const drawn = Array.from({ length: 4 }, () => left.splice(Math.floor(p.rand() * left.length), 1)[0]).sort((a, b) => a - b);
    const out = [];
    for (const i of drawn) { const r = meet(p, RIVALS[i], heroine(p), 10, true); out.push(r); if (!r.win) break; }
    return out;
  };
  return { passOdds, huntOdds, bossOdds, raidOdds, cupOdds, pass, hunt, cup, boss: (p, name) => meet(p, BOSSES[name]), raid: (p) => meet(p, pickOf(p, PASSERS)), heroine, make, fight, guess };
}
