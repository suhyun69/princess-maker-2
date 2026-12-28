import ChoiceCard from './ChoiceCard';
import { contests } from './events';
import Said from './Said';
import { whyNotJoin, type Encounter, type Game } from './state';

export default function Festival({ game, at, onEnter, onJoin }: {
  game: Game; at: string | null; onEnter: (id: string) => void; onJoin: (way: string) => void;
}) {
  const contest = contests.find((c) => c.id === at);
  if (contest) {
    return (
      <>
        <p className="hint">{contest.ask} 고르면 수확제를 치르고 다음 달로 넘어갑니다.</p>
        <div className="choices">{contest.ways.map((w) => <ChoiceCard key={w.id} choice={w} onPick={() => onJoin(w.id)} />)}</div>
      </>
    );
  }
  return (
    <>
      <p className="hint">일 년에 한 번 열리는 축제입니다. 한 가지만 참가할 수 있고, 이번 달에는 다른 일정이 없습니다.</p>
      <div className="choices">{contests.map((c) => <ChoiceCard key={c.id} choice={{ ...c, locked: whyNotJoin(game, c.id) }} onPick={() => onEnter(c.id)} />)}</div>
    </>
  );
}

export function FestivalResult({ joined, next, onDone }: { joined: Encounter; next: string; onDone: () => void }) {
  const contest = contests.find((c) => c.id === joined.who)!;
  const way = contest.ways.find((w) => w.id === joined.choice)!;
  return (
    <>
      <Said who={`${contest.label} · ${way.label}`} text={way.scene} />
      {contest.id !== 'stroll' && <p className="hint">순위는 능력치를 연결한 뒤에 정해집니다.</p>}
      <div className="actions"><button type="button" className="primary" onClick={onDone}>{next}</button></div>
    </>
  );
}
