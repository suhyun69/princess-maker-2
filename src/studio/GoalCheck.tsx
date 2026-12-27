import { NumberField } from './Settings';
import { check, defaultRanges, goals, type GoalRanges, type Seek, type Verdict } from './goals';
import type { Result } from './simulate';

const verdicts: Record<Verdict, { icon: string; label: string }> = {
  good: { icon: '●', label: '좋음' },
  near: { icon: '▲', label: '아쉬움' },
  off: { icon: '■', label: '벗어남' },
};

export default function GoalCheck({ now, base, seek, baseSeek, ranges, onChange }: {
  now: Result; base: Result; seek: Seek | null; baseSeek: Seek | null; ranges: GoalRanges; onChange: (r: GoalRanges) => void;
}) {
  const rows = goals.map((g) => {
    const value = g.measure(now, seek);
    return { g, range: ranges[g.key], value, before: g.measure(base, baseSeek), result: value === null ? null : check(g, ranges[g.key], value) };
  });
  const show = (n: number | null, unit: string) => (n === null ? '…' : unit === '개' ? `${n}개` : `${n.toFixed(1)}%`);
  const count = (v: Verdict) => rows.filter((r) => r.result?.verdict === v).length;
  const set = (key: string, side: 'min' | 'max', n: number) => onChange({ ...ranges, [key]: { ...ranges[key], [side]: n } });
  return (
    <section className="card wide">
      <h2>밸런스 점검</h2>
      <p className="note">목표는 임의로 정한 초안입니다. 원하는 게임에 맞게 바꾸면 판정도 바로 바뀝니다.</p>
      <p className="summary">
        {(['good', 'near', 'off'] as const).map((v) => (
          <span key={v} className={`verdict ${v}`}><i>{verdicts[v].icon}</i> {verdicts[v].label} {count(v)}</span>
        ))}
      </p>
      <div className="scroll">
        <table className="goals">
          <thead><tr><th>판정</th><th>항목</th><th>지금</th><th>기준</th><th>목표</th></tr></thead>
          <tbody>
            {rows.map(({ g, range, value, before, result }) => (
              <tr key={g.key}>
                <td>{result ? <span className={`verdict ${result.verdict}`}><i>{verdicts[result.verdict].icon}</i> {verdicts[result.verdict].label}</span> : '계산 중'}</td>
                <td>
                  <b>{g.name}</b>
                  <small>{g.about}</small>
                  {result?.advice && <small className="advice">→ {result.advice}</small>}
                </td>
                <td><b>{show(value, g.unit)}</b></td>
                <td>{show(before, g.unit)}</td>
                <td>
                  <div className="range">
                    <NumberField label={`${g.name} 목표 최소`} hideLabel min={0} value={range.min} base={defaultRanges[g.key].min} onChange={(n) => set(g.key, 'min', n)} />
                    ~
                    <NumberField label={`${g.name} 목표 최대`} hideLabel min={0} unit={g.unit} value={range.max} base={defaultRanges[g.key].max} onChange={(n) => set(g.key, 'max', n)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
