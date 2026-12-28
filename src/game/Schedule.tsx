import { useState } from 'react';
import ChoiceCard from './ChoiceCard';
import { scheduleChoice, scheduleGroups } from './choices';
import { isPlanned, lastPlan, SLOTS, type Game, type Move } from './state';

export default function Schedule({ game, act, onGo }: { game: Game; act: (m: Move) => void; onGo: () => void }) {
  const firstEmpty = game.plan.indexOf(null);
  const [slot, setSlot] = useState(firstEmpty < 0 ? 0 : firstEmpty);
  const [tab, setTab] = useState(scheduleGroups[0].key);
  const group = scheduleGroups.find((g) => g.key === tab)!;
  const pick = (action: string) => {
    act({ type: 'plan', slot, action });
    // 고르면 다음 빈칸으로 옮겨, 세 번 누르면 한 달이 채워진다.
    const next = game.plan.findIndex((p, i) => i !== slot && p === null);
    if (next >= 0) setSlot(next);
  };
  return (
    <>
      <div className="slots">
        {SLOTS.map((name, i) => {
          const id = game.plan[i];
          const c = id && scheduleChoice(id);
          return (
            <div className={`slot ${i === slot ? 'current' : ''}`} key={name}>
              <button type="button" aria-pressed={i === slot} onClick={() => setSlot(i)}>
                <small>{name}</small>
                {c ? <b><span aria-hidden>{c.icon}</span> {c.label}</b> : <b className="empty">비어 있음</b>}
              </button>
              {c && <button type="button" className="clear" aria-label={`${name} 일정 비우기`} onClick={() => { act({ type: 'plan', slot: i, action: null }); setSlot(i); }}>×</button>}
            </div>
          );
        })}
      </div>
      <div className="kinds">
        {scheduleGroups.map((g) => <button type="button" key={g.key} aria-pressed={g.key === tab} onClick={() => setTab(g.key)}>{g.title}</button>)}
      </div>
      <p className="hint"><b>{SLOTS[slot]}</b>에 할 일을 고르세요. {group.about}</p>
      <div className="choices">
        {group.choices.map((c) => <ChoiceCard key={c.id} choice={c} selected={game.plan[slot] === c.id} onPick={() => pick(c.id)} />)}
      </div>
      <div className="actions">
        <button type="button" disabled={!lastPlan(game)} onClick={() => act({ type: 'repeat' })}>지난달과 똑같이</button>
        <button type="button" className="primary" disabled={!isPlanned(game)} onClick={onGo}>한 달 시작</button>
      </div>
    </>
  );
}
