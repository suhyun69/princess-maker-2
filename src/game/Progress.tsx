import { useEffect, useState } from 'react';
import { scheduleChoice } from './choices';
import { noteText } from './events';
import { gainsText, SLOTS, type Outcome, type Report } from './state';

const SLOT_MS = 1500;
const stateOf = (o: Outcome) => (o.poor ? '돈이 모자라 쉼' : o.days !== undefined ? `10일 중 ${o.days}일 성공` : o.win ? '마침' : '실패');

/** 일정의 from번째 칸부터 to번째 칸 앞까지를 차례로 보여 준다. 결과는 저장되어 있으므로 도중에 닫아도 잃지 않는다. */
export default function Progress({ plan, report, from, to, message, next, onDone }: {
  plan: string[]; report: Report; from: number; to: number; message: string; next: string; onDone: () => void;
}) {
  const [at, setAt] = useState(from);
  const done = at >= to;
  const { sick, bad } = report.condition;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setAt(at + 1), SLOT_MS);
    return () => clearTimeout(timer);
  }, [at, done]);
  return (
    <>
      {sick && <p>🤒 이번 달은 병을 앓아 일도 공부도 잘되지 않습니다.</p>}
      {bad && <p>😤 이번 달은 마음이 비뚤어져 아르바이트가 잘되지 않습니다.</p>}
      <ol className="progress">
        {plan.map((id, i) => {
          const c = scheduleChoice(id);
          const now = i === at && !done;
          const o = i < at ? report.outcomes[i] : undefined;
          return (
            <li key={i} className={i < at ? `done ${o && (!o.win || o.poor || (o.days ?? 10) < 5) ? 'failed' : ''}` : now ? 'now' : ''}>
              <span className="icon" aria-hidden>{c.icon}</span>
              <span className="text"><small>{SLOTS[i]}</small><b>{c.label}</b>{o && <small>{gainsText(o) || '달라진 것 없음'}{o.notes.map((n) => ` ${noteText[n]}`)}</small>}</span>
              <span className="state">{o ? stateOf(o) : now ? '하는 중' : '예정'}</span>
              <i className="meter"><i style={{ animationDuration: `${SLOT_MS}ms` }} /></i>
            </li>
          );
        })}
      </ol>
      <p className="hint" role="status">{done ? message : '일정을 진행하고 있습니다.'}</p>
      {done && to === SLOTS.length && report.close && <p className="hint">달을 마치며: {gainsText(report.close) || '달라진 것 없음'}</p>}
      {done && to === SLOTS.length && report.notes.map((n) => <p key={n}>{noteText[n]}</p>)}
      <div className="actions">
        {done
          ? <button type="button" className="primary" autoFocus onClick={onDone}>{next}</button>
          : <button type="button" onClick={() => setAt(to)}>건너뛰기</button>}
      </div>
    </>
  );
}
