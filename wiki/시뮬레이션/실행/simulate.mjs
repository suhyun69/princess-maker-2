// 위키만으로 밸런싱 스튜디오의 시뮬레이션을 돌린다. src 폴더의 코드는 쓰지 않는다.
// 아이템과 이벤트는 world.mjs, 생활은 life.mjs, 전투는 battle.mjs에 있고, 스튜디오와 게임도 그 파일을 함께 쓴다.
// 수치와 목표는 '수치' 폴더와 '엔딩별 목표' 문서의 표에서 읽고, 계산 순서는 '규칙' 폴더의 문서를 따른다.
//
//   node wiki/시뮬레이션/실행/simulate.mjs [--config 실험값] [--base 기본값] [--runs 3000] [--seed 1] [--seek 60]
//
// --config, --base: 수치 표에서 읽을 열 이름   --seek: 엔딩마다 노려 보는 횟수(0이면 건너뜀)

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DAYS, FULL_BONUS, gainRates, payRates, studyStep, wageStep, zodiacOf } from './life.mjs';
import { CONTESTS, createWorld } from './world.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ───────── 문서의 표 읽기 ─────────

const plain = (cell) => cell.replace(/\[\[([^\]|\\#]+)[^\]]*\]\]/g, '$1').replace(/[*`]/g, '').trim();

/** 문서의 표를 모두 읽는다. 제목은 그 표 바로 위의 제목이다. */
function readTables(path) {
  const tables = [];
  let title = '';
  let table = null;
  for (const line of readFileSync(join(ROOT, `${path}.md`), 'utf8').normalize('NFC').split(/\r?\n/)) {
    const heading = line.match(/^#+\s+(.*)$/);
    if (heading) title = plain(heading[1]);
    if (!line.trim().startsWith('|')) { table = null; continue; }
    const cells = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(plain);
    if (!table) { table = { path, title, head: cells, rows: [] }; tables.push(table); continue; }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    table.rows.push(Object.fromEntries(table.head.map((h, i) => [h, cells[i] ?? ''])));
  }
  return tables;
}
function tableOf(path, title) {
  const found = readTables(path).find((t) => t.title === title);
  if (!found) throw new Error(`${path} 문서에 '${title}' 표가 없습니다.`);
  return found.rows;
}
function number(text, where) {
  const n = Number(text.replaceAll(',', '').replace('−', '-'));
  if (text === '' || !Number.isFinite(n)) throw new Error(`${where}: 숫자가 아닙니다 (${text || '빈칸'})`);
  return n;
}
const listOf = (text) => text.split(',').map((s) => s.trim()).filter(Boolean);

// ───────── 고정값 (수치/고정값) ─────────

const FIXED = '수치/고정값';
const fixed = Object.fromEntries(tableOf(FIXED, '고정 수치').map((r) => [r.이름, number(r.값, `${FIXED} ${r.이름}`)]));
const statNames = tableOf(FIXED, '능력치 순서').flatMap((r) => listOf(r.능력치));
const skillRows = tableOf(FIXED, '평가별 바탕 기술').map((r) => ({ name: r.평가, skills: listOf(r.기술) }));
const reputations = skillRows.map((r) => r.name);
const skills = skillRows.flatMap((r) => r.skills);
const bloodTypes = tableOf(FIXED, '혈액형').map((r) => listOf(r['매달 달라지는 것']).filter((s) => s !== '없음').map((s) => {
  const [, stat, n] = s.match(/^(\S+) ([+−-]\d+)$/);
  return [stat, number(n.replace('+', ''), `${FIXED} 혈액형`)];
}));
const jobOrder = tableOf(FIXED, '근무 순서').flatMap((r) => listOf(r.근무));
const courtiers = tableOf(FIXED, '인맥을 주는 인물').map((r) => ({ name: r.인물, from: r['인맥을 정하는 값'] }));
const REST = '휴식·바캉스';

const quantities = [...statNames, ...reputations];
const at = Object.fromEntries(quantities.map((q, i) => [q, i]));
const REP = statNames.length;
const { 스트레스: STRESS, 체력: HEALTH, 도덕성: MORALITY, 신앙심: FAITH, 예의범절: MANNERS, 화술: SPEECH, 감수성: SENSE, 예술: ART } = at;
const SOCIAL = reputations.indexOf('사교평가');
/** 능력치 위치 → 그 기술이 속한 평가의 순번. 기술이 아니면 -1 */
const fieldOf = statNames.map((s) => skillRows.findIndex((r) => r.skills.includes(s)));
const JESTER = courtiers.length;
const PRINCE = JESTER + 1;
const meetable = [...courtiers.map((c) => c.name), '어릿광대', '청년무관'];

// ───────── 설정 읽기 (수치 폴더) ─────────

/** 표의 한 열(기본값, 추천안, 실험값)을 설정으로 읽는다. */
export function readConfig(column) {
  const pick = (row, where) => {
    if (!(column in row)) throw new Error(`${where}: '${column}' 열이 없습니다.`);
    const n = number(row[column], where);
    const [min, max] = (row.범위 ?? '').split('~').map((s) => s.trim());
    if ((min && n < Number(min)) || (max && n > Number(max))) throw new Error(`${where}: ${n}은(는) 범위(${row.범위})를 벗어났습니다.`);
    return n;
  };
  const keyed = (path) => Object.fromEntries(readTables(path).filter((t) => t.head.includes('설정 키')).flatMap((t) =>
    t.rows.map((r) => [r['설정 키'], pick(r, `${path} ${r.이름}`)])));

  const actions = {};
  for (const { path, title, head, rows } of readTables('수치/행동 수치')) {
    if (!head.includes('항목')) continue;
    const a = { effects: {}, stress: 0, gold: 0 };
    for (const r of rows) {
      if (r[column] === '-') continue; // 이 열에는 없는 효과
      const n = pick(r, `${path} ${title} ${r.항목}`);
      if (r.항목 === '스트레스') a.stress = n;
      else if (r.항목 === '돈') a.gold = n;
      else if (r.항목 === '이력 가중치') a.jobWeight = n;
      else if (r.항목 === '가능한 나이') a.age = n;
      else if (r.항목.startsWith('최소 ') && at[r.항목.slice(3)] < REP) (a.need ??= {})[r.항목.slice(3)] = n;
      else if (r.항목 in at && at[r.항목] < REP) a.effects[r.항목] = n;
      else throw new Error(`${path} ${title}: 모르는 능력치 ${r.항목}`);
    }
    actions[title] = a;
  }
  const startBonus = {};
  for (const r of tableOf('수치/시작값', '별자리에 더하는 값')) startBonus[r.이름] = pick(r, `시작값 ${r.이름}`);
  for (const s of statNames) if (!(s in startBonus)) throw new Error(`시작값에 ${s}이(가) 없습니다.`);
  const [spread] = tableOf('수치/시작값', '개인차');
  const people = {};
  for (const { path, title, head, rows } of readTables('수치/왕궁 수치')) {
    if (!head.includes('항목')) continue;
    people[title] = Object.fromEntries(rows.map((r) => [r.항목, pick(r, `${path} ${title} ${r.항목}`)]));
  }
  const rules = keyed('수치/규칙 수치');
  rules.actionsPerMonth = Math.round(rules.actionsPerMonth);
  return {
    actions, startBonus, startSpread: pick(spread, '시작값 개인차'), rules, people,
    visits: Math.round(people['왕궁 대화']['한 달에 만나는 사람']),
    world: keyed('수치/이벤트 수치'),
    life: keyed('수치/생활 수치'),
    habits: keyed('수치/플레이어 수치'),
    types: tableOf('수치/플레이어 수치', '유형 비중').map((r) => ({
      name: r.유형, targets: r['올리려는 것'] === '-' ? null : listOf(r['올리려는 것']), share: pick(r, `플레이어 수치 ${r.유형}`),
    })),
  };
}

// ───────── 난수 (규칙/난수와 시드) ─────────

export function randomOf(seed, run) {
  let a = (seed * 1_000_003 + run * 7919) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────── 계산 준비와 능력치 (규칙/능력치와 평가 계산) ─────────

function prepare(config) {
  const { rules } = config;
  const move = (name, index) => {
    const a = config.actions[name];
    const effects = Object.entries(a.effects);
    return {
      name, index, gold: a.gold, stress: a.stress,
      pays: payRates(name) ?? [1], gains: effects.map(([s]) => gainRates(name, s)),
      at: effects.map(([s]) => at[s]),
      by: effects.map(([, n]) => (n > 0 ? n * rules.growth : n)),
      job: a.jobWeight === undefined ? null : name.replace(/ 근무$/, ''),
      jobWeight: a.jobWeight ?? 0,
      age: a.age ?? 0,
      needs: Object.keys(a.need ?? {}).map((s) => at[s]),
      least: Object.values(a.need ?? {}),
    };
  };
  const max = statNames.map((s) => (skills.includes(s) ? rules.skillMax : rules.basicMax));
  return {
    config,
    moves: Object.keys(config.actions).filter((n) => n !== REST).map(move),
    rest: move(REST, -1),
    church: Object.keys(config.actions).indexOf('교회 근무'),
    max,
    fieldOf,
    world: createWorld({ at, REP, fieldOf, max, basicMax: rules.basicMax, rate: rules.reputationRate, cap: rules.reputationCap, set: { ...config.world, ...config.life, sickFrom: rules.sickFrom, badFrom: rules.badFrom, months: fixed['진행하는 달'] } }),
    people: courtiers.map(({ name, from }) => {
      const p = config.people[name];
      return { from: at[from], manners: p['예의범절 조건'], per: p['나누는 수'], once: p['1회 최대'], total: p['누적 한도'] };
    }),
    jester: config.people.어릿광대,
  };
}

/** 행동의 효과를 받은 뒤의 값. 아이템과 이벤트를 뺀, 스스로 기른 값이다. */
function after(c, p, i, amount) {
  const { slowdown } = c.config.rules;
  const field = c.fieldOf[i];
  let gain = amount;
  if (amount > 0 && field >= 0) gain *= p.talent[field] * (slowdown ? Math.max(0, 1 - p.own[i] / c.max[i]) ** slowdown : 1);
  return Math.min(c.max[i], Math.max(0, p.own[i] + gain));
}

/** 교육의 단계나 일당의 단계 (규칙/생활 계산) */
const levelOf = (p, m) => (m.job ? wageStep(p.days[m.name] ?? 0) : m.gold < 0 ? studyStep(p.counts[m.index]) : 0);
/** 한 칸을 모두 성공했을 때 k번째 효과의 양 */
const gainOf = (p, m, k) => m.by[k] * (m.gains[k]?.[levelOf(p, m)] ?? 1);

/** 나이와 최소 능력치로 정해지는 근무의 성공률(0~1) (규칙/성공과 스트레스) */
function fitOf(c, p, m) {
  if (p.age < m.age || (m.job && c.world.life.barred(p, m.name))) return 0;
  const margin = p.v[STRESS] * c.config.rules.needStress;
  let fit = 1;
  for (const [k, q] of m.needs.entries()) {
    const spare = p.v[q] - m.least[k];
    if (spare < 0) return 0;
    if (spare < margin) fit *= spare / margin;
  }
  return fit;
}

// ───────── 왕궁 (규칙/왕궁 계산) ─────────

function tieGain(c, p, i) {
  const { from, manners, per, once, total } = c.people[i];
  if (p.v[MANNERS] < manners) return 0;
  return Math.max(0, Math.min(once, total - p.ties[i], Math.floor(p.v[from] / per)));
}
function canMeet(c, p, i) {
  if (p.seen.has(i)) return false;
  if (i === PRINCE) return p.january;
  return i === JESTER ? p.v[SPEECH] >= c.jester['화술 조건'] : p.v[MANNERS] >= c.people[i].manners;
}
function meetForTies(c, p) {
  if (canMeet(c, p, PRINCE)) return PRINCE;
  let best = -1;
  let most = 0;
  for (let i = 0; i < JESTER; i++) {
    const n = canMeet(c, p, i) ? tieGain(c, p, i) : 0;
    if (n > most) [best, most] = [i, n];
  }
  return best;
}

// ───────── 한 판 (규칙/한 판의 진행) ─────────

/** decide는 시작 상태를 보고 {choose, meet, value, care}를 돌려준다. choose는 행동 순번(쉬려면 -1, 떠나려면 무사수행의 목적), meet는 인물 순번(안 가면 -1), value는 달라지는 양의 목록이 얼마나 좋은지, care는 생활을 챙기는 비율이다. */
function play(c, rand, decide, watch = {}) {
  const { config, moves, rest, max, world } = c;
  const { rules, habits } = config;
  const v = new Float64Array(quantities.length);
  const p = {
    v, rand, gold: rules.startGold, jobScores: {}, days: {}, counts: moves.map(() => 0), january: false, seen: new Set(),
    talent: reputations.map(() => 1 + ((rand() * 2 - 1) * rules.talentSpread) / 100),
    met: meetable.map(() => 0), ties: courtiers.map(() => 0),
  };
  world.init(p);
  p.tiesTotal = () => tiesOf(p);
  const { own } = p;
  const blood = bloodTypes[Math.floor(rand() * bloodTypes.length)];
  const [birthMonth, birthDay] = [1 + Math.floor(rand() * 12), 1 + Math.floor(rand() * 28)];
  world.born(p, zodiacOf(birthMonth, birthDay).name, birthMonth, (s) =>
    config.startBonus[s] + (s === '업보' || s === '스트레스' ? 0 : (rand() * 2 - 1) * config.startSpread));
  const rate = () => world.refresh(p);
  const add = (i, amount) => { own[i] = Math.min(max[i], Math.max(0, own[i] + amount)); };
  const visit = (i) => {
    if (i < JESTER) p.ties[i] += tieGain(c, p, i);
    if (i === JESTER) {
      add(SENSE, c.jester['감수성 증가']);
      p.minus[SOCIAL] += Math.min(c.jester['사교평가 감소'], v[REP + SOCIAL]);
      rate();
    }
    p.met[i]++;
    if (world.on && i === JESTER && p.met[i] === c.jester['하프까지 만남']) world.gain(p, '왕가의 하프');
    p.seen.add(i);
  };

  const { choose, meet, value, care } = decide(p);
  const count = (name) => p.counts[moves.findIndex((m) => m.name === name)] ?? 0;
  const restAt = habits.restAt + (rand() * 2 - 1) * habits.restSpread;
  watch.month?.(0, p, false, false);

  for (let month = 1; month <= fixed['진행하는 달']; month++) {
    world.begin(p, month, value, {
      fight: count('검술 교육') + count('격투술 교육'),
      magic: count('마법 교육'),
      house: count('집안일') + count('식당 근무') + count('주점 근무'),
    }, care);
    const sick = v[STRESS] - v[HEALTH] >= rules.sickFrom;
    const bad = v[STRESS] - Math.max(v[MORALITY], v[FAITH]) >= rules.badFrom;
    p.january = month % fixed['한 해의 달 수'] === p.cal.newYear;
    p.seen.clear();
    for (let n = 0; n < config.visits && !p.away; n++) {
      const i = meet(p);
      if (i < 0 || !canMeet(c, p, i)) break;
      visit(i);
    }
    for (let slot = 0; slot < rules.actionsPerMonth && !p.away; slot++) {
      let pick = v[STRESS] >= restAt ? -1 : choose(p);
      // 불량일 때는 쉬어도 풀리지 않아, 대신 교회에서 마음을 다잡는다.
      if (pick === -1 && bad && !sick && fitOf(c, p, moves[c.church]) > 0) pick = c.church;
      if (typeof pick !== 'number') {
        const win = world.travel(p, pick);
        watch.trip?.(pick, win);
        continue;
      }
      if (pick < 0) {
        const relief = rest.stress / -50;
        world.rest(p, world.bestRest(p, value, { sick, bad }, relief), relief);
        watch.move?.(rest, 1);
        continue;
      }
      const m = moves[pick];
      // 하루의 성공률 (규칙/성공과 스트레스)
      let chance = 100 - Math.max(0, v[STRESS] - rules.stressFrom) * rules.stressPenalty;
      if (sick) chance -= rules.sickPenalty;
      chance = Math.max(rules.minSuccess, chance);
      if (m.gold < 0 && v[STRESS] > v[HEALTH]) chance = Math.min(chance, (100 * v[HEALTH]) / (2 * v[STRESS] - v[HEALTH]));
      if (bad && m.job) chance *= 1 - (world.life.malice(p) >= config.life.heavyFrom ? config.life.badHeavy : rules.badPenalty) / 100;
      chance = Math.min(chance, 100 * fitOf(c, p, m));
      // 한 칸은 열흘이다.
      let days = 0;
      for (let d = 0; d < DAYS; d++) if (rand() * 100 < chance) days++;
      const share = days / DAYS;
      const pay = costOf(c, p, m);
      p.gold += pay < 0 ? pay : pay * share * (days === DAYS ? FULL_BONUS : 1);
      const amounts = m.by.map((_, k) => gainOf(p, m, k) * (m.gold < 0 ? share : 1));
      m.at.forEach((i, k) => { own[i] = after(c, p, i, amounts[k]); });
      if (days) {
        p.counts[pick]++;
        if (m.job) {
          p.jobScores[m.job] = (p.jobScores[m.job] ?? 0) + m.jobWeight;
          p.days[m.name] = (p.days[m.name] ?? 0) + days;
        }
      }
      add(STRESS, m.stress);
      world.life.home(p, m.name);
      rate();
      watch.move?.(m, share);
    }
    for (const [stat, n] of blood) add(at[stat], n);
    rate();
    world.end(p, value, count('미술 교육'));
    if (rand() * 100 < rules.deathChance && v[STRESS] - v[HEALTH] >= rules.deathFrom) return { ending: 'X01', p };
    watch.month?.(month, p, sick, bad);
  }
  return { ending: judge(c, p), p };
}

// ───────── 엔딩 판정 (규칙/엔딩 판정식) ─────────

const gradeOf = (n) => (n >= 421 ? 'S' : n >= 381 ? 'A' : n >= 311 ? 'B' : n >= 211 ? 'C' : 'D');

function judge(c, p) {
  const { rules } = c.config;
  const s = Object.fromEntries(quantities.map((q, i) => [q, p.v[i]]));
  const count = (name) => p.counts[c.moves.findIndex((m) => m.name === name)] ?? 0;
  const sensitive = s.감수성 > s.지능 && s.감수성 > s.신앙심;

  // 1순위: 업보
  if (s.업보 >= 500 && s.전사평가 >= 300 && s.마법평가 >= 200) return 'K01';
  if ((s.도덕성 <= 0 && s.업보 >= 100) || (s.도덕성 < 30 && s.업보 >= 250)) {
    if (s.전사평가 >= 211) return s.기품 < 200 ? 'K04' : s.매력 >= 200 ? 'K02' : 'K03';
    if (s.기품 >= 200 && s.매력 >= 200 && s.화술 >= 70 && s.성품 >= 70) return 'K05';
    return s.매력 < 200 && s.화술 >= 70 ? 'K06' : 'K07';
  }
  // 2순위: 예술
  if (skills.every((k) => k === '예술' || s.예술 > s[k])) {
    if (s.화술 >= 80 && p.met[JESTER] >= c.jester['하프까지 만남']) return 'A01';
    if (s.지능 >= 300) return 'A02';
    return count('미술 교육') >= count('무용 교육') ? 'A03' : 'A04';
  }
  // 3순위: 평가
  const scores = reputations.map((r) => s[r]);
  const top = Math.max(...scores);
  if (top - Math.min(...scores) < 50) {
    const grade = top >= rules.evenS ? 'S' : top >= rules.evenA ? 'A' : top >= rules.evenB ? 'B' : top >= rules.evenC ? 'C' : 'D';
    if (grade === 'S') return s.기품 >= 800 ? 'M01' : 'M02';
    if (grade === 'A' || grade === 'B') {
      const k = s.지능 >= s.도덕성 && s.지능 >= s.신앙심 ? 0 : s.도덕성 >= s.신앙심 ? 1 : 2;
      return (grade === 'A' ? ['M03', 'M04', 'M05'] : ['M06', 'M07', 'M08'])[k];
    }
    let best = jobOrder.length;
    let most = 0;
    jobOrder.forEach((job, i) => {
      const n = p.jobScores[job] ?? 0;
      if (n >= rules.jobScoreMin && n > most) [best, most] = [i, n];
    });
    return grade + String(best + 1).padStart(2, '0');
  }
  const g = gradeOf(top);
  switch (reputations[scores.indexOf(top)]) {
    case '전사평가':
      if (g === 'C' || g === 'D') return s.도덕성 >= (g === 'C' ? 30 : 50) ? 'F06' : 'F07';
      if (s.도덕성 < 30) return 'F08';
      if (g === 'S') return sensitive ? 'F01' : 'F02';
      if (g === 'A') return s.기품 >= 100 ? 'F03' : 'F05';
      return s.기품 >= 150 ? 'F04' : 'F05';
    case '마법평가':
      if (g === 'S' || g === 'A') return s.도덕성 < 50 ? 'G04' : g === 'A' ? 'G03' : sensitive ? 'G01' : 'G02';
      return g === 'B' ? 'G05' : g === 'C' ? 'G06' : s.기품 >= 100 ? 'G07' : 'G08';
    case '사교평가':
      if (g === 'S') return s.매력 < 500 ? 'S01' : 'S02';
      if (g === 'A') return 'S02';
      if (g === 'B') return s.기품 >= s.매력 ? 'S03' : 'S04';
      if (g === 'C') return s.지능 >= s.감수성 ? 'S05' : 'S06';
      return s.매력 >= 150 ? 'S07' : 'S08';
    default: return 'H01';
  }
}

// ───────── 플레이어 유형 (규칙/플레이어 유형) ─────────

const tiesOf = (p) => Math.min(fixed['인맥 최대'], p.ties.reduce((a, b) => a + b, fixed['인맥 시작값']));
/** 한 칸에 드는 수업료(−)나 모두 성공했을 때의 일당(+). 수업료에는 배율과 인맥 할인을 적용한다. */
const costOf = (c, p, m) => {
  const full = m.gold * DAYS * (m.pays[levelOf(p, m)] ?? 1);
  return m.gold < 0 ? full * c.config.life.tuition * c.world.discount(p) : full;
};

/** 할 수 있는 행동 가운데 가중치대로 하나를 뽑는다. 조건이 모자라 실패하기 쉬운 근무는 그만큼 덜 고른다. 없으면 -1 */
function pickWeighted(c, p, weight) {
  const weights = c.moves.map((m, i) => (p.gold + Math.min(0, costOf(c, p, m)) < 0 ? 0 : weight(i) * fitOf(c, p, m)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = p.rand() * total;
  if (total === 0) return -1;
  const pick = weights.findIndex((w) => (roll -= w) < 0);
  return pick < 0 ? weights.findLastIndex((w) => w > 0) : pick;
}

const endingRows = tableOf('규칙/엔딩별 목표', '엔딩 목록').map((r) => {
  const [id, ...name] = r.엔딩.split(' ');
  return { id, name: name.join(' '), page: r.엔딩, group: r['엔딩 그룹'], grade: r['점검 등급'] };
});
const groups = [...new Set(endingRows.map((e) => e.group))];
const groupOf = Object.fromEntries(endingRows.map((e) => [e.id, e.group]));

/** 가장 낮은 평가의 순번 */
function lowest(p) {
  let low = 0;
  for (let r = 1; r < reputations.length; r++) if (p.v[REP + r] < p.v[REP + low]) low = r;
  return low;
}
/** 유형별 플레이어가 i번째 값이 n만큼 달라지는 것을 얼마나 반기는지 */
function wantOf(world, p, type, low, targets, i, n) {
  if (i === STRESS) return -n / 40;
  if (i >= REP) {
    if (type === '균형') return i - REP === low ? n / 5 : 0;
    return targets.some((t) => fieldOf[t] === i - REP && t !== ART) ? n / 5 : 0;
  }
  if (type === '일탈') return i === at.업보 ? n / 5 : i === MORALITY ? -n / 10 : n / 60;
  if (i === at.업보) return -n / 10;
  if (i === SENSE && n > 0 && type !== '무작위' && world.life.restless(p, n)) return -10;
  if (i === MORALITY) return n < 0 && p.v[i] + n < 40 ? -5 : n / 30;
  if (targets.includes(i)) return n / 4;
  if (i === ART && n > 0 && type !== '예술' && type !== '무작위' && p.v[i] + n > Math.max(0, ...skills.filter((s) => s !== '예술').map((s) => p.v[at[s]]))) return -5;
  return n / 60;
}

export function simulate(config, runs, seed) {
  const c = prepare(config);
  const { moves, jester } = c;
  const { habits, types } = config;
  const months = fixed['진행하는 달'];
  const jobs = moves.flatMap((m, i) => (m.job ? [i] : []));
  const raises = (targets) => moves.map((m) => m.at.some((i, k) => m.by[k] > 0 && targets.includes(statNames[i])));
  const goals = Object.fromEntries(types.filter((t) => t.targets).map((t) => [t.name, raises(t.targets)]));
  /** 근무 하나만 하는 플레이어의 목표. 아직 조건이 모자라면 그 조건을 올리는 행동을 한다. */
  const jobGoals = moves.map((m, i) => ({ only: moves.map((_, k) => k === i), prepare: raises(m.needs.map((q) => statNames[q])) }));
  /** 감수성을 올리는 행동 */
  const moody = raises(['감수성']);
  const fieldGoals = skillRows.map((r) => raises(r.skills));
  const out = {
    runs, endings: {}, byType: {}, typeRuns: {}, sick: 0, bad: 0, months: 0, harp: 0, bond: 0,
    people: Object.fromEntries(meetable.map((n) => [n, { visits: 0, ties: 0, met: 0, full: 0 }])),
    world: { trips: 0, kinds: {}, contests: Object.fromEntries(CONTESTS.map((n) => [n, 0])), items: {} },
    actions: Object.fromEntries(Object.keys(config.actions).map((n) => [n, { tries: 0, wins: 0 }])),
    monthly: Array.from({ length: months + 1 }, () => ({ rep: reputations.map(() => 0), ties: 0, stress: 0, health: 0, alive: 0 })),
  };
  const shareTotal = types.reduce((sum, t) => sum + t.share, 0);

  for (let run = 0; run < runs; run++) {
    let left = ((run + 0.5) / runs) * (shareTotal || types.length);
    const type = types.find((t) => (left -= shareTotal ? t.share : 1) < 0) ?? types[0];
    const { ending, p: end } = play(c, randomOf(seed, run), (p) => {
      const taste = moves.map(() => Math.exp((p.rand() + p.rand() + p.rand() - 1.5) * 2 * habits.variety));
      const ownJob = jobs[Math.floor(p.rand() * jobs.length)];
      const targets = (type.targets ?? []).map((s) => at[s]);
      const value = (list) => {
        const low = type.name === '균형' ? lowest(p) : -1;
        let sum = 0;
        for (const [i, n] of list) sum += wantOf(c.world, p, type.name, low, targets, i, n);
        return sum;
      };
      return {
        value, care: config.life.care,
        choose: () => {
          if (c.world.on && p.rand() * 100 < config.world.trip) {
            const aimless = type.name === '무작위' || type.name === '한 직업';
            const [trip, worth] = aimless ? [c.world.anyTrip(p, value), 1] : c.world.bestTrip(p, value);
            if (trip && worth > 0) return trip;
          }
          const low = lowest(p);
          const goal = type.name === '균형' ? fieldGoals[low]
            : type.name === '한 직업' ? jobGoals[ownJob][fitOf(c, p, moves[ownJob]) < 0.5 ? 'prepare' : 'only'] : goals[type.name];
          const calm = type.name === '무작위' || !c.world.life.restless(p, 15);
          return pickWeighted(c, p, (i) => taste[i] * (goal?.[i] ? habits.focus : 1) * (calm || !moody[i] ? 1 : 0.1));
        },
        meet: () => {
          if (type.name === '무작위') {
            const open = meetable.flatMap((_, i) => (canMeet(c, p, i) ? [i] : []));
            return open.length ? open[Math.floor(p.rand() * open.length)] : -1;
          }
          if (type.name === '예술' && p.met[JESTER] < jester['하프까지 만남'] && canMeet(c, p, JESTER)) return JESTER;
          return meetForTies(c, p);
        },
      };
    }, {
      trip: (trip, win) => { const k = (out.world.kinds[trip.kind] ??= { tries: 0, wins: 0 }); k.tries++; if (win) k.wins++; },
      move: (m, share) => { const a = out.actions[m.name]; a.tries++; a.wins += share; },
      month: (n, p, sick, bad) => {
        const m = out.monthly[n];
        reputations.forEach((_, i) => { m.rep[i] += p.v[REP + i]; });
        m.ties += tiesOf(p);
        m.stress += p.v[STRESS];
        m.health += p.v[HEALTH];
        m.alive++;
        if (n) out.months++;
        if (sick) out.sick++;
        if (bad) out.bad++;
      },
    });
    meetable.forEach((name, i) => {
      const person = out.people[name];
      person.visits += end.met[i];
      if (end.met[i]) person.met++;
      if (i >= JESTER) return;
      person.ties += end.ties[i];
      if (end.ties[i] >= c.people[i].total) person.full++;
    });
    if (end.met[JESTER] >= jester['하프까지 만남']) out.harp++;
    if (end.met[PRINCE] * config.people.청년무관['왕자와의 관계 증가'] >= fixed['프린세스 기준']) out.bond++;
    out.world.trips += end.trips;
    CONTESTS.forEach((name, i) => { out.world.contests[name] += end.wins[i]; });
    for (const name in end.items) out.world.items[name] = (out.world.items[name] ?? 0) + 1;
    out.endings[ending] = (out.endings[ending] ?? 0) + 1;
    out.typeRuns[type.name] = (out.typeRuns[type.name] ?? 0) + 1;
    const own = (out.byType[type.name] ??= {});
    own[groupOf[ending]] = (own[groupOf[ending]] ?? 0) + 1;
  }
  for (const m of out.monthly) {
    if (!m.alive) continue;
    m.rep = m.rep.map((n) => n / m.alive);
    for (const k of ['ties', 'stress', 'health']) m[k] /= m.alive;
  }
  return out;
}

// ───────── 엔딩 노리기 (규칙/엔딩 노리기, 규칙/엔딩별 목표) ─────────

const MARGIN = 5;
/** 가출하지 않게 감수성보다 높여 두는 폭 */
const ROOM = 15;
const basics = ['체력', '근력', '지능', '기품', '매력', '도덕성', '신앙심'].map((s) => at[s]);
/** 근무를 준비할 때 견딜 생각을 하는 스트레스 */
const STRESS_ROOM = 40;
/** 근무의 조건을 갖추는 일을 그 근무를 하는 것에 견준 가치 */
const PREPARE = 0.8;
const GRADE_RANGE = { S: [421, Infinity], A: [381, 420], B: [311, 380], C: [211, 310], D: [0, 210] };
const otherSkills = skills.filter((s) => s !== '예술').map((s) => at[s]);

/** '추가 목표' 칸의 문구 하나를 범위를 바꾸는 함수로 읽는다. */
function readGoal(text, id) {
  let m;
  if ((m = text.match(/^(.+) \((\S+평가) (\d+)부터\)$/)) && m[2] in at) {
    const [goal, q, from] = [readGoal(m[1], id), at[m[2]], Number(m[3])];
    return (v, r) => { if (v[q] >= from) goal(v, r); };
  }
  if ((m = text.match(/^(\S+) ≥ max\((.+)\) \+ (\d+)$/))) {
    const [q, others, n] = [at[m[1]], m[2].split('·').map((s) => at[s.trim()]), Number(m[3])];
    if (q !== undefined && others.every((o) => o !== undefined)) return (v, r) => { r.lo[q] = Math.max(...others.map((o) => v[o])) + n; };
  }
  if ((m = text.match(/^(\S+) ([≥≤]) (\d+|제한 없음)$/)) && m[1] in at) {
    const [q, side, n] = [at[m[1]], m[2] === '≥' ? 'lo' : 'hi', m[3] === '제한 없음' ? Infinity : Number(m[3])];
    return (v, r) => { r[side][q] = n; };
  }
  if ((m = text.match(/^(\S+) ≤ (\S+) − (\d+) \(최소 (\d+)\)$/)) && m[1] in at && m[2] in at) {
    const [q, other, less, least] = [at[m[1]], at[m[2]], Number(m[3]), Number(m[4])];
    return (v, r) => { r.hi[q] = Math.max(least, v[other] - less); };
  }
  if ((m = text.match(/^근무 이력: (.+)$/)) && (m[1] === '없음' || jobOrder.includes(m[1]))) return (v, r) => { r.job = m[1]; };
  if ((m = text.match(/^(.+ 교육) > (.+ 교육)$/))) return (v, r) => { r.prefer = [m[1], m[2]]; };
  if (text === '왕가의 하프') return (v, r) => { r.harp = true; };
  throw new Error(`엔딩별 목표 ${id}: 읽을 수 없는 목표 (${text})`);
}

const bases = {
  없음: () => {},
  일반: (v, r) => {
    r.lo[MORALITY] = 30 + MARGIN;
    r.hi[at.업보] = 450;
    let top = otherSkills[0];
    for (const i of otherSkills) if (v[i] > v[top]) top = i;
    r.hi[ART] = v[top];
    if (v[ART] > v[top]) r.lo[top] = v[ART] + 1;
  },
  업보: (v, r) => { r.hi[MORALITY] = 30 - MARGIN; r.lo[at.업보] = 250 + MARGIN; r.hi[at.업보] = 490; },
  예술: (v, r) => {
    bases.일반(v, r);
    let top = 0;
    for (const i of otherSkills) { top = Math.max(top, v[i]); r.hi[i] = 90; }
    r.lo[ART] = top + MARGIN;
    r.hi[ART] = Infinity;
  },
  만능: (v, r, rules, grade) => {
    bases.일반(v, r);
    const floor = { S: rules.evenS, A: rules.evenA, B: rules.evenB, C: rules.evenC, D: 0 };
    const from = floor[grade];
    const to = Math.min(...Object.values(floor).filter((n) => n > from), Infinity) - 1;
    let top = REP;
    for (let i = REP + 1; i < v.length; i++) if (v[i] > v[top]) top = i;
    const target = Math.max(from + MARGIN, v[top]);
    for (let i = REP; i < v.length; i++) { r.lo[i] = i === top ? target : target - 50 + 2 * MARGIN; r.hi[i] = to - MARGIN; }
  },
  전문: (v, r, rules, grade, reputation) => {
    bases.일반(v, r);
    const top = at[reputation];
    let low = Infinity;
    for (let i = REP; i < v.length; i++) if (i !== top) low = Math.min(low, v[i]);
    const [from, to] = GRADE_RANGE[grade] ?? [0, Infinity];
    r.lo[top] = Math.max(from + MARGIN, low + 50 + MARGIN);
    r.hi[top] = to - MARGIN;
    const ceiling = Math.max(v[top], r.lo[top]) - MARGIN;
    for (let i = REP; i < v.length; i++) if (i !== top) r.hi[i] = ceiling;
  },
};
const plans = Object.fromEntries(tableOf('규칙/엔딩별 목표', '목표 표').map((r) => {
  const id = r.엔딩.split(' ')[0];
  if (!bases[r['바탕 목표']]) throw new Error(`엔딩별 목표 ${id}: 모르는 바탕 목표 (${r['바탕 목표']})`);
  const more = r['추가 목표'] === '-' ? [] : listOf(r['추가 목표']).map((g) => readGoal(g, id));
  return [id, (v, range, rules) => {
    bases[r['바탕 목표']](v, range, rules, r.등급, r.평가);
    for (const g of more) g(v, range);
  }];
}));
export const seekable = Object.keys(plans);

export function seek(config, runs, seed, ids = seekable, onEnd) {
  const c = prepare(config);
  const { moves, jester } = c;
  const { rules, habits } = config;
  const gain = new Float64Array(quantities.length);
  let touched = [];
  /** 행동 i가 성공했을 때 값마다 얼마나 달라지는지 gain에 적는다. p가 없으면 재능과 감속을 빼고 잰다. */
  const measure = (p, i) => {
    for (const q of touched) gain[q] = 0;
    touched = [];
    moves[i].at.forEach((q, k) => {
      const by = moves[i].by[k];
      // 교육은 처음 단계에서 적게 배우므로, 고를 때는 적어도 네 단계의 평균만큼은 배운다고 본다.
      const n = p ? after(c, p, q, by > 0 ? Math.max(by, gainOf(p, moves[i], k)) : gainOf(p, moves[i], k)) - p.own[q] : by;
      gain[q] = n;
      touched.push(q);
      if (fieldOf[q] < 0) return;
      const r = REP + fieldOf[q];
      if (!touched.includes(r)) touched.push(r);
      gain[r] += n * rules.reputationRate;
    });
  };
  const best = quantities.map(() => 0);
  moves.forEach((_, i) => { measure(null, i); for (const q of touched) best[q] = Math.max(best[q], gain[q]); });
  const unit = best.map((b) => 1 / (b || 10));
  const byName = Object.fromEntries(moves.map((m, i) => [m.name, i]));

  let range;
  let aimed = [];
  /** 능력치가 그대로면 범위도 그대로다. */
  const aim = (id, p) => {
    if (aimed[0] === id && aimed[1] === p && aimed[2] === p.stamp) return;
    aimed = [id, p, p.stamp];
    range = { lo: new Float64Array(quantities.length), hi: new Float64Array(quantities.length).fill(Infinity) };
    plans[id](p.v, range, rules);
    // 감수성이 기본 능력치 가운데 가장 높으면 가출한다. 가까워지면 그다음으로 높은 능력치를 함께 올린다.
    let next = basics[0];
    for (const q of basics) if (p.v[q] > p.v[next]) next = q;
    if (p.v[SENSE] > p.v[next] - ROOM) range.lo[next] = Math.max(range.lo[next], p.v[SENSE] + ROOM);
  };
  const outside = (q, x) => Math.max(0, range.lo[q] - x, x - range.hi[q]);
  const closer = (q, from, to) => (outside(q, from) - outside(q, to)) * unit[q];

  /** 아이템이나 이벤트로 달라지는 양이 목표에 얼마나 다가가는지 */
  const valueOf = (id, p) => (list) => {
    aim(id, p);
    let sum = 0;
    for (const [q, n] of list) {
      sum += closer(q, p.v[q], p.v[q] + n);
      if (q === SENSE && n > 0 && c.world.life.restless(p, n)) sum -= 5;
      if (q === ART && n > 0 && p.v[ART] + n > range.hi[ART]) sum -= 50;
    }
    return sum;
  };

  const jobValue = (p, i) => {
    const { job, jobWeight } = moves[i];
    if (!range.job || !job) return 0;
    const min = rules.jobScoreMin;
    const score = p.jobScores[job] ?? 0;
    if (range.job === '없음') return score + jobWeight >= min ? -5 : -score / min / 2;
    let rival = 0;
    for (const [k, n] of Object.entries(p.jobScores)) if (k !== range.job) rival = Math.max(rival, n);
    const own = p.jobScores[range.job] ?? 0;
    if (job === range.job) return own < Math.max(min, rival + 1) ? 1 : 0;
    return score + jobWeight >= Math.max(own, min) ? -1 : 0;
  };
  const value = (p, i) => {
    measure(p, i);
    let sum = jobValue(p, i);
    for (const q of touched) sum += closer(q, p.v[q], p.v[q] + gain[q]);
    if (gain[SENSE] > 0 && c.world.life.restless(p, gain[SENSE])) sum -= 5;
    if (range.prefer) {
      const [more, less] = range.prefer;
      const ahead = p.counts[byName[more]] - p.counts[byName[less]];
      if (moves[i].name === less && ahead <= 1) sum -= 5;
      if (moves[i].name === more && ahead <= 0) sum += 1;
    }
    return sum;
  };
  const SOCIAL_AT = REP + SOCIAL;
  const jesterValue = (p) =>
    closer(SENSE, p.v[SENSE], p.v[SENSE] + jester['감수성 증가'])
    + closer(SOCIAL_AT, p.v[SOCIAL_AT], Math.max(0, p.v[SOCIAL_AT] - jester['사교평가 감소']));

  const choose = (id, p) => {
    const slip = p.rand() * 100 < habits.slip;
    aim(id, p);
    const values = moves.map((_, i) => value(p, i));
    // 조건이 모자란 근무는 성공할 만큼만 값을 친다. 가장 아쉬운 근무 하나는 그 조건을 갖추는 행동에 값을 더 준다.
    let [closed, lack] = [-1, 1e-9];
    moves.forEach((m, i) => {
      if (values[i] <= 0) return;
      const fit = fitOf(c, p, m);
      const lost = values[i] * (1 - fit);
      values[i] *= fit;
      if (lost > lack) [closed, lack] = [i, lost];
    });
    if (closed >= 0) moves[closed].needs.forEach((q, k) => {
      const short = moves[closed].least[k] + STRESS_ROOM * rules.needStress - p.v[q];
      if (short <= 0) return;
      moves.forEach((m, i) => {
        if (!m.at.includes(q)) return;
        measure(p, i);
        values[i] += Math.max(0, Math.min(short, gain[q])) * unit[q] * lack * PREPARE * fitOf(c, p, m);
      });
    });
    const affordable = (i) => p.gold + Math.min(0, costOf(c, p, moves[i])) >= 0;
    let top = -1;
    values.forEach((n, i) => { if (n > 1e-9 && (top < 0 || n > values[top])) top = i; });
    const [trip, worth] = c.world.bestTrip(p, valueOf(id, p));
    if (trip && !slip && worth > 1e-9 && (top < 0 || worth > values[top])) return trip;
    if (top < 0) return -1;
    if (slip) return pickWeighted(c, p, () => 1);
    if (affordable(top)) return top;
    let earn = -1;
    let most = -Infinity;
    values.forEach((n, i) => {
      const fit = fitOf(c, p, moves[i]);
      if (!affordable(i) || !fit) return;
      const need = costOf(c, p, moves[top]);
      const worth = n - (need && costOf(c, p, moves[i]) / need) * 0.5 * (moves[i].gold > 0 ? fit : 1);
      if (worth > most) [earn, most] = [i, worth];
    });
    return earn;
  };
  const meet = (id, p) => {
    if (!canMeet(c, p, JESTER)) return meetForTies(c, p);
    aim(id, p);
    const wanted = range.harp ? p.met[JESTER] < jester['하프까지 만남'] : p.met[JESTER] < jester['하프까지 만남'] - 1 && jesterValue(p) > 1e-9;
    return wanted ? JESTER : meetForTies(c, p);
  };

  return Object.fromEntries(ids.map((id) => {
    let wins = 0;
    for (let run = 0; run < runs; run++) {
      const { ending } = play(c, randomOf(seed, run), (p) => ({ choose: () => choose(id, p), meet: () => meet(id, p), value: valueOf(id, p), care: 100 - habits.slip }));
      if (ending === id) wins++;
      onEnd?.(id, run, ending);
    }
    return [id, wins / runs];
  }));
}

// ───────── 밸런스 점검 (규칙/결과와 밸런스 점검, 수치/밸런스 목표) ─────────

const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const idsOfGrade = (g) => endingRows.filter((e) => e.grade === g).map((e) => e.id);
const intended = Object.fromEntries(tableOf('수치/밸런스 목표', '유형에 맞는 계열').map((r) => [r.유형, listOf(r.계열)]));

export function measures(r, s) {
  const seekMean = (g) => s && mean(idsOfGrade(g).map((id) => s[id])) * 100;
  const fit = Object.entries(intended).filter(([t]) => r.typeRuns[t]);
  const last = r.monthly.at(-1);
  const acts = Object.entries(r.actions).filter(([n]) => n !== REST).map(([, a]) => a);
  const tries = acts.reduce((n, a) => n + a.tries, 0);
  return {
    'S등급 성공률': seekMean('S'), 'A등급 성공률': seekMean('A'), 'B등급 성공률': seekMean('B'),
    'C등급 성공률': seekMean('C'), 'D등급 성공률': seekMean('D'),
    '노려도 안 되는 엔딩': s && Object.entries(s).filter(([id, n]) => n < 0.03 && !idsOfGrade('S').includes(id)).length,
    '노린 대로 되는 정도': fit.length ? mean(fit.map(([t, gs]) => gs.reduce((n, g) => n + (r.byType[t][g] ?? 0), 0) / r.typeRuns[t])) * 100 : null,
    '가장 흔한 엔딩의 비율': (Math.max(0, ...Object.entries(r.endings).filter(([id]) => id !== 'X01').map(([, n]) => n)) / r.runs) * 100,
    '네 평가의 성장 차이': last.alive && Math.min(...last.rep) > 0 ? (Math.max(...last.rep) / Math.min(...last.rep) - 1) * 100 : null,
    '행동 성공률': tries ? (acts.reduce((n, a) => n + a.wins, 0) / tries) * 100 : null,
    '질병인 달': (r.sick / (r.months || 1)) * 100,
    사망: ((r.endings.X01 ?? 0) / r.runs) * 100,
  };
}
export const effectiveCount = (r) =>
  Math.exp(-Object.values(r.endings).reduce((sum, n) => sum + (n / r.runs) * Math.log(n / r.runs), 0));

// ───────── 결과 문서 ─────────

const pct = (n) => `${(n * 100).toFixed(1)}%`;
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');

function report({ now, base, nowSeek, baseSeek, config, baseName, seed, seekRuns }) {
  const [a, b] = [measures(now, nowSeek), measures(base, baseSeek)];
  const goals = tableOf('수치/밸런스 목표', '목표 범위').map((g) => {
    if (!(g.항목 in a)) throw new Error(`밸런스 목표: 모르는 항목 (${g.항목})`);
    const [min, max, near] = ['최소', '최대', '아쉬움 폭'].map((k) => number(g[k], `밸런스 목표 ${g.항목}`));
    const n = a[g.항목];
    const show = (x) => (x === null ? '-' : g.단위 === '개' ? `${x}개` : `${x.toFixed(1)}%`);
    const gap = n === null ? null : Math.max(min - n, n - max);
    const verdict = gap === null ? '계산 안 함' : gap <= 0 ? '● 좋음' : gap <= near ? '▲ 아쉬움' : '■ 벗어남';
    return [verdict, g.항목, show(n), show(b[g.항목]), `${min}~${max}${g.단위}`, gap > 0 ? (n < min ? g['낮을 때'] : g['높을 때']) : ''];
  });
  const share = (r, id) => (r.endings[id] ?? 0) / r.runs;
  const groupShare = (r, g) => endingRows.filter((e) => e.group === g).reduce((n, e) => n + share(r, e.id), 0);
  const kinds = (r) => `${Object.keys(r.endings).filter((id) => id !== 'X01').length} / ${endingRows.length - 1}`;
  const most = (r) => {
    const [id, n] = Object.entries(r.endings).sort((x, y) => y[1] - x[1])[0];
    return `[[${endingRows.find((e) => e.id === id).page}]] ${pct(n / r.runs)}`;
  };
  const types = Object.keys(now.typeRuns);
  const each = (n, r) => (n / r.runs).toFixed(1);
  const year = fixed['한 해의 달 수'];
  const text = [
    '---\n타입: "시뮬레이션 결과"\ntags:\n  - "시뮬레이션"\n---',
    '상위 문서: [[시뮬레이션]]',
    `\`실행/simulate.mjs\`가 만든 문서다. 다시 실행하면 덮어쓴다.\n\n- 지금: \`${config}\` 열, 기준: \`${baseName}\` 열\n- 플레이 ${now.runs.toLocaleString()}회, 시드 ${seed}, 엔딩마다 노리기 ${seekRuns}회`,
    '## 요약', table(['항목', '지금', '기준'], [
      ['나온 직업 엔딩', kinds(now), kinds(base)],
      ['고른 정도', `${effectiveCount(now).toFixed(1)}종`, `${effectiveCount(base).toFixed(1)}종`],
      ['가장 많은 엔딩', most(now), most(base)],
      ['사망', pct(share(now, 'X01')), pct(share(base, 'X01'))],
      ['질병인 달', pct(now.sick / (now.months || 1)), pct(base.sick / (base.months || 1))],
      ['불량인 달', pct(now.bad / (now.months || 1)), pct(base.bad / (base.months || 1))],
    ]),
    '## 밸런스 점검', '항목의 뜻은 [[결과와 밸런스 점검]], 목표는 [[밸런스 목표]]에 있다.',
    table(['판정', '항목', '지금', '기준', '목표', '손볼 곳'], goals),
    '## 계열별 엔딩 비율', table(['계열', '지금', '기준'], groups.map((g) => [g, pct(groupShare(now, g)), pct(groupShare(base, g))])),
    '## 플레이어 유형별 결과', '한 줄의 합이 100%다.',
    table(['유형', ...groups], types.map((t) => [t, ...groups.map((g) => (now.byType[t][g] ? pct(now.byType[t][g] / now.typeRuns[t]) : '–'))])),
    '## 달별 평균', `살아 있는 플레이어의 평균이다. ${year}개월이 한 해다.`,
    table(['지난 달', ...reputations.map((r) => `[[${r}]]`), '인맥', '[[스트레스]]', '[[체력]]', '생존'],
      now.monthly.flatMap((m, n) => (n % year === 0 ? [[n, ...[...m.rep, m.ties, m.stress, m.health].map((x) => (m.alive ? x.toFixed(1) : '-')), pct(m.alive / now.runs)]] : []))),
    '## 행동', table(['행동', '선택', '성공'], Object.entries(now.actions).map(([n, x]) => {
      const total = Object.values(now.actions).reduce((sum, y) => sum + y.tries, 0);
      return [`[[${n}]]`, pct(x.tries / (total || 1)), n === REST || !x.tries ? '–' : pct(x.wins / x.tries)];
    })),
    '## 왕궁에서 만난 사람', '횟수와 인맥은 플레이어 한 명당 평균이다.',
    table(['인물', '만난 플레이어', '횟수', '얻은 인맥', '기준 인맥', '한도 채움'], meetable.map((n, i) => {
      const [x, y] = [now.people[n], base.people[n]];
      return [`[[${n} (왕궁 인물)]]`, pct(x.met / now.runs), each(x.visits, now), ...(i < JESTER ? [each(x.ties, now), each(y.ties, base), pct(x.full / now.runs)] : ['-', '-', '-'])];
    })),
    `- [[왕가의 하프]]를 얻은 플레이어: ${pct(now.harp / now.runs)} (기준 ${pct(base.harp / base.runs)})\n- [[왕자와의 관계]] ${fixed['프린세스 기준']} 이상: ${pct(now.bond / now.runs)} (기준 ${pct(base.bond / base.runs)})`,
    '## 아이템과 이벤트', `플레이어 한 명당 평균이다. [[무사수행]]은 ${each(now.world.trips, now)}번(기준 ${each(base.world.trips, base)}번) 떠났다.`,
    table(['무사수행·수확제', '횟수', '성공'], [
      ...Object.entries(now.world.kinds).sort((x, y) => y[1].tries - x[1].tries).map(([n, k]) => [n, (k.tries / now.runs).toFixed(2), pct(k.wins / k.tries)]),
      ...Object.entries(now.world.contests).map(([n, k]) => [`${n} 우승`, (k / now.runs).toFixed(2), '–']),
    ]),
    `끝까지 가진 비율: ${Object.entries(now.world.items).sort((x, y) => y[1] - x[1]).slice(0, 16).map(([n, k]) => `[[${n}]] ${Math.round((k / now.runs) * 100)}%`).join(' · ')}`,
    '## 엔딩별 비율', "'노리면'은 그 엔딩만 노리는 플레이어의 성공률이다.",
    table(['계열', '엔딩', '지금', '기준', '노리면', '노리면(기준)'], endingRows.map((e) => {
      const of = (s) => (s && e.id in s ? `${Math.round(s[e.id] * 100)}%` : '–');
      return [e.group, `[[${e.page}]]`, pct(share(now, e.id)), pct(share(base, e.id)), of(nowSeek), of(baseSeek)];
    })),
  ].join('\n\n');
  writeFileSync(join(ROOT, '시뮬레이션 결과.md'), `${text}\n`);
  for (const [verdict, name, x, y, goal] of goals) console.log(`${verdict}\t${name}: ${x} (기준 ${y}, 목표 ${goal})`);
  console.log('\n자세한 결과: wiki/시뮬레이션/시뮬레이션 결과.md');
}

function main() {
  const options = { config: '실험값', base: '기본값', runs: '3000', seed: '1', seek: '60' };
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !(key in options) || args[i + 1] === undefined) throw new Error(`모르는 옵션: ${args[i]}`);
    options[key] = args[i + 1].normalize('NFC');
  }
  const whole = (key, min) => {
    const n = Number(options[key]);
    if (!Number.isInteger(n) || n < min) throw new Error(`--${key}에는 ${min} 이상의 정수를 적어 주세요.`);
    return n;
  };
  const [runs, seed, seekRuns] = [whole('runs', 1), whole('seed', 0), whole('seek', 0)];
  const [config, base] = [readConfig(options.config), readConfig(options.base)];
  const trial = (c) => (seekRuns ? seek(c, seekRuns, seed) : null);
  report({
    now: simulate(config, runs, seed), base: simulate(base, runs, seed), nowSeek: trial(config), baseSeek: trial(base),
    config: options.config, baseName: options.base, seed, seekRuns,
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
