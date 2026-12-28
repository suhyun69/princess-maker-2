import { useState } from 'react';
import { bloods, daysIn, type Heroine } from './state';

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

export default function Setup({ onStart }: { onStart: (h: Heroine) => void }) {
  const [h, setH] = useState<Heroine>({ name: '', birthMonth: 4, birthDay: 1, blood: 'A' });
  const name = h.name.trim();
  return (
    <form className="window setup" onSubmit={(e) => { e.preventDefault(); if (name) onStart({ ...h, name }); }}>
      <h1>딸을 맞이합니다</h1>
      <p>오늘부터 8년, 열 살 소녀의 아버지가 됩니다. 어떤 아이인가요?</p>
      <label className="line">이름
        <input value={h.name} maxLength={10} required autoFocus autoComplete="off" placeholder="열 글자까지" onChange={(e) => setH({ ...h, name: e.target.value })} />
      </label>
      <div className="line">
        <span>생일</span>
        <select aria-label="태어난 달" value={h.birthMonth} onChange={(e) => {
          const birthMonth = Number(e.target.value);
          setH({ ...h, birthMonth, birthDay: Math.min(h.birthDay, daysIn(birthMonth)) });
        }}>{range(12).map((m) => <option key={m} value={m}>{m}월</option>)}</select>
        <select aria-label="태어난 날" value={h.birthDay} onChange={(e) => setH({ ...h, birthDay: Number(e.target.value) })}>
          {range(daysIn(h.birthMonth)).map((d) => <option key={d} value={d}>{d}일</option>)}
        </select>
      </div>
      <fieldset className="line">
        <legend>혈액형</legend>
        {bloods.map((b) => (
          <label className="pill" key={b}><input type="radio" name="blood" checked={h.blood === b} onChange={() => setH({ ...h, blood: b })} />{b}형</label>
        ))}
      </fieldset>
      <button className="primary" disabled={!name}>육성 시작</button>
    </form>
  );
}
