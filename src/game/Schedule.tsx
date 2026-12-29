import { useState } from 'react';
import ChoiceCard from './ChoiceCard';
import { scheduleChoice, scheduleGroups } from './choices';
import { goldOf, isPlanned, lastPlan, levelName, oddsOf, SLOTS, whyNotPlan, type Game, type Move } from './state';

export default function Schedule({ game, act, onGo }: { game: Game; act: (m: Move) => void; onGo: () => void }) {
  const firstEmpty = game.plan.indexOf(null);
  const [slot, setSlot] = useState(firstEmpty < 0 ? 0 : firstEmpty);
  const [tab, setTab] = useState(scheduleGroups[0].key);
  const group = scheduleGroups.find((g) => g.key === tab)!;
  const cost = -game.plan.reduce((sum, id) => sum + (id ? Math.min(0, goldOf(game, id)) : 0), 0);
  const gold = (id: string) => { const n = Math.round(goldOf(game, id)); return n ? `${n > 0 ? '최대 +' : '−'}${Math.abs(n)}G` : undefined; };
  const note = (id: string) => { const odds = oddsOf(game, id); return [levelName(game, id), gold(id), odds !== undefined && `성공 ${Math.round(odds)}%`].filter(Boolean).join(' · ') || undefined; };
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
        {group.choices.map((c) => <ChoiceCard key={c.id} choice={{ ...c, note: note(c.id), locked: whyNotPlan(game, c.id) }} selected={game.plan[slot] === c.id} onPick={() => pick(c.id)} />)}
      </div>
      <p className="hint">스트레스 <b>{Math.floor(game.stats.스트레스)}</b>, 체력 <b>{Math.floor(game.stats.체력)}</b>. 한 칸은 열흘이고 하루마다 성공을 가립니다. 스트레스가 쌓이면 실패가 늘고(일터가 바라는 능력치에 여유가 없으면 더 많이), 체력을 넘으면 병이 납니다.{cost > game.sim.gold && ' 소지금이 모자랄 수 있습니다. 돈을 못 내는 칸은 쉬게 됩니다.'}</p>
      <div className="actions">
        <button type="button" disabled={!lastPlan(game)} onClick={() => act({ type: 'repeat' })}>지난달과 똑같이</button>
        <button type="button" className="primary" disabled={!isPlanned(game)} onClick={onGo}>한 달 시작</button>
      </div>
    </>
  );
}
