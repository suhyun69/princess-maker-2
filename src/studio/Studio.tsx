import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { courtiers, HARP, jester, prince, PRINCESS_BOND, TIES_MAX } from '../castle';
import { endingGroups } from '../endings';
import { endingRules } from '../rules';
import { allReputations, MONTHS, playerTypes, sanitize, type Config } from './config';
import GoalCheck from './GoalCheck';
import { gradeIds, sanitizeRanges, type GoalRanges, type Seek } from './goals';
import LineChart from './LineChart';
import { seekable } from './seek';
import recommendedFile from './recommended.json';
import Settings from './Settings';
import { effectiveCount, groupOfEnding, type Result } from './simulate';
import './studio.css';

const STORAGE = 'balance-studio';
/** 2부터 한 달 행동 수의 기본값이 3이고, 4부터 등급별 목표가 S·A·B·C·D로 나뉘었고, 5부터 B·C·D 목표가, 6부터 아이템·이벤트를 넣으면서 S 목표가 바뀌었고, 7부터 별자리·생활·전투가 들어갔다. */
const VERSION = 7;
const defaults = sanitize(null);
/** 밸런스 점검의 목표에 맞춰 여러 조합을 시뮬레이션해 찾은 수치 */
const recommended = sanitize(recommendedFile);
const RUNS = [1000, 3000, 10000];
const allEndings = endingGroups.flatMap((g) => g.endings.map((e) => ({ ...e, group: g })));
const seriesColors = ['#338ced', '#e76624', '#00a888', '#d28e05'];

/** 엔딩마다 노려 보는 횟수와, 나눠서 계산할 작업자 수 */
const SEEK_RUNS = 60;
const SEEK_WORKERS = 3;

type State = { config: Config; baseline: Config; ranges: GoalRanges };
function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? 'null');
    const state = { config: sanitize(saved?.config), baseline: sanitize(saved?.baseline), ranges: sanitizeRanges(saved?.ranges) };
    // 예전 기본값(1회)으로 저장된 것은 새 기본값으로 옮긴다.
    if (saved && saved.version !== VERSION) {
      const { s, a, b, c, d } = sanitizeRanges(null);
      Object.assign(state.ranges, { s, a, b, c, d });
    }
    if (saved && !(saved.version >= 2)) {
      for (const c of [state.config, state.baseline]) {
        if (c.rules.actionsPerMonth === 1) c.rules.actionsPerMonth = defaults.rules.actionsPerMonth;
      }
    }
    return state;
  } catch {
    return { config: sanitize(null), baseline: sanitize(null), ranges: sanitizeRanges(null) };
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const whole = (n: number) => `${Math.round(n * 100)}%`;

function useSimulation(config: Config, baseline: Config, runs: number, seed: number) {
  const [out, setOut] = useState<{ now: Result; base: Result } | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const worker = useRef<Worker | null>(null);
  const latest = useRef(0);
  useEffect(() => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      // 그사이 수치가 또 바뀌었으면 옛 결과는 버린다.
      if (data.id !== latest.current) return;
      setOut({ now: data.now, base: data.base });
      setBusy(false);
      setError(false);
    };
    w.onerror = () => { setBusy(false); setError(true); };
    worker.current = w;
    return () => w.terminate();
  }, []);
  useEffect(() => {
    setBusy(true);
    const id = ++latest.current;
    const timer = setTimeout(() => worker.current?.postMessage({ id, config, baseline, runs, seed }), 250);
    return () => clearTimeout(timer);
  }, [config, baseline, runs, seed]);
  return { out, busy, error };
}

/** 엔딩별 난이도. 오래 걸리므로 나눠서 계산하고, 수치가 바뀌면 하던 계산을 그만둔다. */
function useSeek(config: Config | null, seed: number): Seek | null {
  const [done, setDone] = useState<{ config: Config; seed: number; seek: Seek } | null>(null);
  useEffect(() => {
    if (!config) return;
    const workers: Worker[] = [];
    const timer = setTimeout(() => {
      const seek: Seek = {};
      let left = SEEK_WORKERS;
      for (let i = 0; i < SEEK_WORKERS; i++) {
        const w = new Worker(new URL('./seekWorker.ts', import.meta.url), { type: 'module' });
        w.onmessage = ({ data }) => {
          Object.assign(seek, data);
          w.terminate();
          if (--left === 0) setDone({ config, seed, seek });
        };
        w.postMessage({ config, runs: SEEK_RUNS, seed, ids: seekable.filter((_, k) => k % SEEK_WORKERS === i) });
        workers.push(w);
      }
    }, 600);
    return () => { clearTimeout(timer); workers.forEach((w) => w.terminate()); };
  }, [config, seed]);
  return done && done.config === config && done.seed === seed ? done.seek : null;
}

const groupShare = (r: Result, key: string) =>
  Object.entries(r.endings).reduce((sum, [id, n]) => sum + (groupOfEnding[id] === key ? n : 0), 0) / r.runs;

function Tile({ label, value, base, note }: { label: string; value: string; base: string; note: string }) {
  return (
    <div className="tile" title={note}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{value === base ? '기준과 같음' : `기준 ${base}`}</small>
    </div>
  );
}

const Card = ({ title, note, children, wide }: { title: string; note?: string; children: ReactNode; wide?: boolean }) => (
  <section className={`card ${wide ? 'wide' : ''}`}>
    <h2>{title}</h2>
    {note && <p className="note">{note}</p>}
    {children}
  </section>
);

/** 왕궁에서 누구를 얼마나 만났는지 */
function CastleCard({ now, base }: { now: Result; base: Result }) {
  const rows = courtiers.map((c) => ({ ...c, now: now.castle.people[c.name], base: base.castle.people[c.name] }));
  const each = (r: Result, n: number) => (n / r.runs).toFixed(1);
  const special = [
    { name: jester.name, label: `${HARP}를 얻음`, of: (r: Result) => r.castle.harp },
    { name: prince.name, label: `왕자와의 관계 ${PRINCESS_BOND} 이상`, of: (r: Result) => r.castle.bond },
  ];
  return (
    <Card title="왕궁에서 만난 사람" note={`플레이어 한 명당 평균입니다. 인맥의 최대치는 ${TIES_MAX.toLocaleString()}입니다.`}>
      <div className="scroll">
        <table className="endings castle">
          <thead><tr><th>인물</th><th>만난 플레이어</th><th>횟수</th><th>얻은 인맥</th><th>기준</th><th>한도 채움</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className={r.now.met ? '' : 'none'}>
                <td>{r.name}</td><td>{pct(r.now.met / now.runs)}</td><td>{each(now, r.now.visits)}</td>
                <td>{each(now, r.now.ties)}</td><td>{each(base, r.base.ties)}</td><td>{pct(r.now.full / now.runs)}</td>
              </tr>
            ))}
            {special.map((s) => (
              <tr key={s.name}>
                <td>{s.name}</td><td>{pct(now.castle.people[s.name].met / now.runs)}</td><td>{each(now, now.castle.people[s.name].visits)}</td>
                <td colSpan={3}>{s.label} {pct(s.of(now) / now.runs)} (기준 {pct(s.of(base) / base.runs)})</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** 무사수행과 수확제를 얼마나 겪었고 어떤 아이템을 갖고 끝났는지 */
function WorldCard({ now, base }: { now: Result; base: Result }) {
  const each = (n: number, r: Result) => (n / r.runs).toFixed(2);
  const kinds = Object.entries(now.world.kinds).sort((a, b) => b[1].tries - a[1].tries);
  const items = Object.entries(now.world.items).sort((a, b) => b[1] - a[1]);
  if (!now.world.trips && !items.length) return null;
  return (
    <Card title="아이템과 이벤트" note={`플레이어 한 명당 평균입니다. 무사수행은 ${each(now.world.trips, now)}번(기준 ${each(base.world.trips, base)}번) 떠났습니다.`}>
      <div className="scroll">
        <table className="endings castle">
          <thead><tr><th>무사수행·수확제</th><th>횟수</th><th>성공</th></tr></thead>
          <tbody>
            {kinds.map(([name, k]) => <tr key={name}><td>{name}</td><td>{each(k.tries, now)}</td><td>{pct(k.wins / (k.tries || 1))}</td></tr>)}
            {Object.entries(now.world.contests).map(([name, n]) => <tr key={name}><td>{name} 우승</td><td>{each(n, now)}</td><td>–</td></tr>)}
          </tbody>
        </table>
        <p className="note">끝까지 가진 비율: {items.slice(0, 16).map(([name, n]) => `${name} ${whole(n / now.runs)}`).join(' · ')}</p>
      </div>
    </Card>
  );
}

function Results({ now, base, seek, baseSeek, ranges, onRanges }: {
  now: Result; base: Result; seek: Seek | null; baseSeek: Seek | null; ranges: GoalRanges; onRanges: (r: GoalRanges) => void;
}) {
  const [onlyMissing, setOnlyMissing] = useState(false);
  const kinds = (r: Result) => Object.keys(r.endings).filter((id) => id !== 'X01').length;
  const top = (r: Result) => {
    const [id, n] = Object.entries(r.endings).sort((a, b) => b[1] - a[1])[0];
    return `${allEndings.find((e) => e.id === id)!.name} ${pct(n / r.runs)}`;
  };
  const dead = (r: Result) => pct((r.endings.X01 ?? 0) / r.runs);
  const groups = endingGroups.map((g) => ({ ...g, now: groupShare(now, g.key), base: groupShare(base, g.key) }));
  const scale = Math.max(0.01, ...groups.flatMap((g) => [g.now, g.base]));
  const hardest = seek && allEndings.filter((e) => e.id in seek).map((e) => ({ e, rate: seek[e.id] })).filter(({ e, rate }) => rate > 0 || !gradeIds.S.includes(e.id)).sort((a, b) => a.rate - b.rate).slice(0, 12);
  const alive = now.monthly.filter((m) => m.alive > 0).length > MONTHS;
  const listed = onlyMissing ? allEndings.filter((e) => !now.endings[e.id]) : allEndings;
  const endingScale = Math.max(...Object.values(now.endings)) / now.runs;
  const types = playerTypes.filter((t) => now.typeRuns[t.key]);
  return (
    <>
      <div className="tiles">
        <Tile label="나온 직업 엔딩" value={`${kinds(now)} / 74`} base={`${kinds(base)} / 74`} note="한 번이라도 나온 직업 엔딩의 수" />
        <Tile label="고른 정도" value={`${effectiveCount(now).toFixed(1)}종`} base={`${effectiveCount(base).toFixed(1)}종`} note="지금 분포가 몇 가지 엔딩이 똑같이 나오는 것과 같은지. 클수록 고르다." />
        <Tile label="가장 많은 엔딩" value={top(now)} base={top(base)} note="가장 자주 나온 엔딩과 비율" />
        <Tile label="사망" value={dead(now)} base={dead(base)} note="18세 전에 숨진 비율" />
        <Tile label="질병인 달" value={pct(now.sickRate)} base={pct(base.sickRate)} note="전체 달 가운데 질병 상태로 시작한 달" />
        <Tile label="불량인 달" value={pct(now.badRate)} base={pct(base.badRate)} note="전체 달 가운데 불량 상태로 시작한 달" />
      </div>
      <div className="cards">
        <GoalCheck now={now} base={base} seek={seek} baseSeek={baseSeek} ranges={ranges} onChange={onRanges} />
        <Card title="계열별 엔딩 비율" note="막대는 지금 수치, 세로선은 비교 기준의 결과입니다.">
          <div className="bars">
            {groups.map((g) => (
              <div className="bar-row" key={g.key} title={`${g.label}: 지금 ${pct(g.now)}, 기준 ${pct(g.base)}`}>
                <span>{g.label}</span>
                <div className="track">
                  <div className="bar" style={{ width: `${(g.now / scale) * 100}%` }} />
                  <div className="base-mark" style={{ left: `${(g.base / scale) * 100}%` }} />
                </div>
                <b>{pct(g.now)}</b>
              </div>
            ))}
          </div>
        </Card>
        <Card title="노려도 어려운 엔딩" note="그 엔딩만 노리는 플레이어 60명의 성공률입니다. 낮은 것부터 12개입니다.">
          {hardest ? (
            <div className="bars">
              {hardest.map(({ e, rate }) => (
                <div className="bar-row" key={e.id} title={endingRules[e.id].join(' · ')}>
                  <span>{e.name}</span>
                  <div className="track"><div className="bar" style={{ width: `${rate * 100}%` }} /></div>
                  <b>{whole(rate)}</b>
                </div>
              ))}
            </div>
          ) : <p>계산 중…</p>}
        </Card>
        <Card wide title="플레이어 유형별 결과" note="각 유형이 어느 계열로 끝나는지 보여 줍니다. 한 줄의 합이 100%입니다.">
          <div className="scroll">
            <table className="heat">
              <thead><tr><th>유형</th>{endingGroups.map((g) => <th key={g.key}>{g.label}</th>)}</tr></thead>
              <tbody>
                {types.map((t) => (
                  <tr key={t.key}>
                    <th title={t.hint}>{t.name}</th>
                    {endingGroups.map((g) => {
                      const share = (now.byType[t.key]?.[g.key] ?? 0) / now.typeRuns[t.key];
                      return (
                        <td
                          key={g.key} title={`${t.name} → ${g.label} ${pct(share)}`}
                          style={{ background: `color-mix(in oklab, #1b64be ${Math.round(share * 100)}%, #262626)` }}
                        >{share ? pct(share) : '–'}</td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        {alive && (
          <>
            <Card title="평균 평가의 성장" note="점선은 등급이 오르는 값입니다. 살아 있는 플레이어의 평균입니다.">
              <LineChart
                label="나이에 따른 4대 평가 평균"
                series={allReputations.map((r, i) => ({ name: r, color: seriesColors[i], values: now.monthly.map((m) => m.reputations[r]) }))}
                marks={[{ value: 211, label: 'C등급' }, { value: 311, label: 'B등급' }, { value: 381, label: 'A등급' }, { value: 421, label: 'S등급' }]}
              />
            </Card>
            <Card title="평균 스트레스와 체력" note="스트레스가 체력을 넘으면 질병이 됩니다.">
              <LineChart
                label="나이에 따른 스트레스와 체력 평균"
                series={[
                  { name: '스트레스', color: seriesColors[1], values: now.monthly.map((m) => m.stress) },
                  { name: '체력', color: seriesColors[0], values: now.monthly.map((m) => m.health) },
                ]}
              />
            </Card>
            <Card title="평균 인맥의 성장" note="왕궁에서 쌓은 인맥입니다. 살아 있는 플레이어의 평균입니다.">
              <LineChart
                label="나이에 따른 인맥 평균"
                series={[
                  { name: '지금', color: seriesColors[0], values: now.monthly.map((m) => m.ties) },
                  { name: '기준', color: seriesColors[3], values: base.monthly.map((m) => m.ties) },
                ]}
              />
            </Card>
          </>
        )}
        <CastleCard now={now} base={base} />
        <WorldCard now={now} base={base} />
        <Card wide title="엔딩별 비율">
          <label className="check"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} /> 안 나온 엔딩만 보기</label>
          <div className="scroll">
            <table className="endings">
              <thead><tr><th>계열</th><th>엔딩</th><th>지금</th><th>기준</th><th title="그 엔딩만 노리는 플레이어의 성공률">노리면</th><th>조건</th></tr></thead>
              <tbody>
                {listed.map((e) => {
                  const share = (now.endings[e.id] ?? 0) / now.runs;
                  return (
                    <tr key={e.id} className={share ? '' : 'none'}>
                      <td>{e.group.label}</td>
                      <td>{e.name}</td>
                      <td>
                        <div className="mini"><div style={{ width: `${(share / endingScale) * 100}%` }} /></div>
                        {pct(share)}
                      </td>
                      <td>{pct((base.endings[e.id] ?? 0) / base.runs)}</td>
                      <td>{seek ? (e.id in seek ? whole(seek[e.id]) : '–') : '…'}</td>
                      <td>{endingRules[e.id].join(' · ')}{seek && gradeIds.S.includes(e.id) && seek[e.id] === 0 && ' (이번에는 0회. A등급의 노력에 이벤트·아이템 보너스까지 필요)'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}

export default function Studio() {
  const [{ config, baseline, ranges }, setState] = useState(load);
  const [runs, setRuns] = useState(3000);
  const [seed, setSeed] = useState(1);
  const [message, setMessage] = useState('');
  const { out, busy, error } = useSimulation(config, baseline, runs, seed);
  const changed = useMemo(() => !same(config, baseline), [config, baseline]);
  const seek = useSeek(config, seed);
  const otherSeek = useSeek(changed ? baseline : null, seed);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE, JSON.stringify({ version: VERSION, config, baseline, ranges })); } catch { /* 저장할 수 없으면 이번에만 쓴다. */ }
  }, [config, baseline, ranges]);

  const update = (change: (draft: Config) => void) => setState((s) => {
    const next = structuredClone(s.config);
    change(next);
    return { ...s, config: next };
  });
  const exportFile = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...config, ranges }, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'balance.json' }).click();
    URL.revokeObjectURL(url);
  };
  const importFile = async (file: File) => {
    try {
      const raw = JSON.parse(await file.text());
      if (!raw?.actions || !raw?.rules) throw new Error();
      setState((s) => ({ ...s, config: sanitize(raw), ranges: raw.ranges ? sanitizeRanges(raw.ranges) : s.ranges }));
      setMessage(`${file.name}을(를) 불러왔습니다.`);
    } catch {
      setMessage(`${file.name}은(는) 밸런스 파일이 아닙니다.`);
    }
  };

  return (
    <div className="studio">
      <aside><Settings config={config} update={update} result={out?.now ?? null} /></aside>
      <main>
        <div className="toolbar">
          <label>플레이 횟수{' '}
            <select value={runs} onChange={(e) => setRuns(Number(e.target.value))}>
              {RUNS.map((n) => <option key={n} value={n}>{n.toLocaleString()}회</option>)}
            </select>
          </label>
          <button type="button" onClick={() => setSeed((s) => s + 1)} title="다른 운으로 다시 계산해 결과가 우연인지 확인합니다">운 바꾸기</button>
          <span className="gap" />
          <button type="button" disabled={!changed} onClick={() => setState((s) => ({ ...s, baseline: s.config }))} title="지금 수치를 비교 기준으로 삼습니다">비교 기준으로 저장</button>
          <button type="button" disabled={!changed} onClick={() => setState((s) => ({ ...s, config: s.baseline }))}>기준으로 되돌리기</button>
          <button type="button" className="primary" disabled={same(config, recommended)} onClick={() => setState((s) => ({ ...s, config: recommended }))} title="밸런스 점검의 목표에 맞춰 찾은 수치로 바꿉니다">추천안 적용</button>
          <button type="button" disabled={same(config, defaults)} onClick={() => setState((s) => ({ ...s, config: defaults }))}>기본값</button>
          <span className="gap" />
          <button type="button" onClick={exportFile}>내보내기</button>
          <button type="button" onClick={() => picker.current?.click()}>불러오기</button>
          <input
            ref={picker} type="file" accept="application/json,.json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }}
          />
          <span className="status" role="status">{error ? '계산하지 못했습니다. 새로고침해 주세요.' : busy ? '계산 중…' : message}</span>
        </div>
        {out ? (
          <Results
            now={out.now} base={out.base} seek={seek} baseSeek={changed ? otherSeek : seek}
            ranges={ranges} onRanges={(r) => setState((s) => ({ ...s, ranges: r }))}
          />
        ) : !error && <p>첫 결과를 계산하고 있습니다. 몇 초 걸릴 수 있습니다.</p>}
      </main>
    </div>
  );
}
