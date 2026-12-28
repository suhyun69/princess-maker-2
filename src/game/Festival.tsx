import ChoiceCard from './ChoiceCard';
import { contests } from './events';
import Gained from './Gained';
import Said from './Said';
import { contestOdds, whyNotJoin, type Game, type Report } from './state';

const odds = (n?: number) => (n === undefined ? undefined : `우승 ${Math.round(n * 100)}%`);

export default function Festival({ game, at, onEnter, onJoin }: {
  game: Game; at: string | null; onEnter: (id: string) => void; onJoin: (way: string) => void;
}) {
  const contest = contests.find((c) => c.id === at);
  if (contest) {
    return (
      <>
        <p className="hint">{contest.ask} {contest.index !== undefined && '무엇을 골라도 우승할 확률은 같습니다. '}고르면 수확제를 치르고 다음 달로 넘어갑니다.</p>
        <div className="choices">{contest.ways.map((w) => <ChoiceCard key={w.id} choice={w} onPick={() => onJoin(w.id)} />)}</div>
      </>
    );
  }
  return (
    <>
      <p className="hint">일 년에 한 번 열리는 축제입니다. 한 가지만 참가할 수 있고, 이번 달에는 다른 일정이 없습니다.</p>
      <div className="choices">{contests.map((c) => <ChoiceCard key={c.id} choice={{ ...c, note: odds(contestOdds(game, c.id)), locked: whyNotJoin(game, c.id) }} onPick={() => onEnter(c.id)} />)}</div>
    </>
  );
}

export function FestivalResult({ joined, next, onDone }: { joined: NonNullable<Report['contest']>; next: string; onDone: () => void }) {
  const contest = contests.find((c) => c.id === joined.id)!;
  const way = contest.ways.find((w) => w.id === joined.way)!;
  return (
    <>
      <Said who={`${contest.label} · ${way.label}`} text={way.scene} />
      {contest.id === 'fight' && !joined.won && <p>{joined.rounds ? `${joined.rounds}번 이기고 다음 상대에게 졌습니다.` : '첫 상대에게 졌습니다.'}</p>}
      {contest.index !== undefined && <><p><b>{joined.won ? contest.win : contest.lose}</b></p><Gained of={joined} /></>}
      <div className="actions"><button type="button" className="primary" onClick={onDone}>{next}</button></div>
    </>
  );
}
