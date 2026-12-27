import { useState } from 'react';
import { MONTHS } from './config';

export type Series = { name: string; color: string; values: number[] };

const W = 560;
const H = 230;
const L = 40;
const R = 74;
const T = 14;
const B = 28;
const ageOf = (month: number) => 10 + (month / MONTHS) * 8;

/** 끝 이름표가 겹치지 않도록 위아래로 벌린다. */
function spread(ys: number[], gap: number) {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  order.forEach((o, k) => { if (k) o.y = Math.max(o.y, order[k - 1].y + gap); });
  const over = order.length ? order.at(-1)!.y - (H - B) : 0;
  if (over > 0) order.forEach((o) => { o.y -= over; });
  const out: number[] = [];
  for (const o of order) out[o.i] = o.y;
  return out;
}

export default function LineChart({ label, series, marks = [] }: {
  label: string; series: Series[]; marks?: { value: number; label: string }[];
}) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(10, ...series.flatMap((s) => s.values)) * 1.08;
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => top / s <= 5) ?? 2000;
  const x = (m: number) => L + (m / MONTHS) * (W - L - R);
  const y = (v: number) => H - B - (v / top) * (H - T - B);
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const shownMarks = marks.filter((m) => m.value <= top);
  const ends = spread(series.map((s) => y(s.values[MONTHS])), 14);
  return (
    <div className="chart">
      <div className="chart-legend">
        {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const m = (((e.clientX - box.left) / box.width) * W - L) / (W - L - R);
          setAt(m >= -0.03 && m <= 1.03 ? Math.round(Math.min(1, Math.max(0, m)) * MONTHS) : null);
        }}
        onPointerLeave={() => setAt(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
            <text x={L - 6} y={y(t) + 4} textAnchor="end">{t}</text>
          </g>
        ))}
        {shownMarks.map((m) => (
          <g key={m.label}>
            <line className="mark" x1={L} x2={W - R} y1={y(m.value)} y2={y(m.value)} />
            <text x={L + 4} y={y(m.value) - 4}>{m.label}</text>
          </g>
        ))}
        {[10, 12, 14, 16, 18].map((age) => (
          <text key={age} x={x(((age - 10) / 8) * MONTHS)} y={H - 8} textAnchor="middle">{age}세</text>
        ))}
        {series.map((s, i) => (
          <g key={s.name}>
            <polyline points={s.values.map((v, m) => `${x(m)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />
            <text x={W - R + 6} y={ends[i] + 4}>{s.name}</text>
          </g>
        ))}
        {at !== null && (
          <g>
            <line className="cross" x1={x(at)} x2={x(at)} y1={T} y2={H - B} />
            {series.map((s) => <circle key={s.name} cx={x(at)} cy={y(s.values[at])} r={4} fill={s.color} stroke="#1e1e1e" strokeWidth={2} />)}
          </g>
        )}
      </svg>
      {at !== null && (
        <div className="tip" style={{ top: 34, ...(at > MONTHS / 2 ? { right: `${100 - ((x(at) - 10) / W) * 100}%` } : { left: `${((x(at) + 10) / W) * 100}%` }) }}>
          <b>{ageOf(at).toFixed(1)}세 · {at}개월</b>
          {series.map((s) => <div key={s.name}><i style={{ background: s.color }} />{s.name} <strong>{s.values[at].toFixed(0)}</strong></div>)}
        </div>
      )}
    </div>
  );
}
