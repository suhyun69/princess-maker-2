import { useEffect, useState } from 'react';
import { scheduleChoice } from './choices';
import { SLOTS } from './state';

const SLOT_MS = 1500;

/** 일정의 from번째 칸부터 to번째 칸 앞까지를 차례로 보여 준다. 결과는 저장되어 있으므로 도중에 닫아도 잃지 않는다. */
export default function Progress({ plan, from, to, message, next, onDone }: {
  plan: string[]; from: number; to: number; message: string; next: string; onDone: () => void;
}) {
  const [at, setAt] = useState(from);
  const done = at >= to;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setAt(at + 1), SLOT_MS);
    return () => clearTimeout(timer);
  }, [at, done]);
  return (
    <>
      <ol className="progress">
        {plan.map((id, i) => {
          const c = scheduleChoice(id);
          const now = i === at && !done;
          return (
            <li key={i} className={i < at ? 'done' : now ? 'now' : ''}>
              <span className="icon" aria-hidden>{c.icon}</span>
              <span className="text"><small>{SLOTS[i]}</small><b>{c.label}</b></span>
              <span className="state">{i < at ? '마침' : now ? '하는 중' : '예정'}</span>
              <i className="meter"><i style={{ animationDuration: `${SLOT_MS}ms` }} /></i>
            </li>
          );
        })}
      </ol>
      <p className="hint" role="status">{done ? message : '일정을 진행하고 있습니다.'}</p>
      <div className="actions">
        {done
          ? <button type="button" className="primary" autoFocus onClick={onDone}>{next}</button>
          : <button type="button" onClick={() => setAt(to)}>건너뛰기</button>}
      </div>
    </>
  );
}
