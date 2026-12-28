import ChoiceCard from './ChoiceCard';
import { foeChoices, regionOf, regions, roamChoices, TRIP_TURNS } from './events';
import { itemOf } from './places';
import Said from './Said';
import type { Game, Trip } from './state';

export default function Adventure({ game, trip, onPick }: { game: Game; trip: Trip; onPick: (choice: string) => void }) {
  const region = regionOf(trip.region);
  if (!region) {
    const weapon = game.worn.무기;
    return (
      <>
        <p className="hint">어디로 떠날까요? {weapon ? `무기: ${itemOf(weapon).label}` : '지금은 무기 없이 떠납니다.'}</p>
        <div className="choices">{regions.map((r) => <ChoiceCard key={r.id} choice={r} onPick={() => onPick(r.id)} />)}</div>
      </>
    );
  }
  const foe = region.foes.find((f) => f.id === trip.foe);
  const left = TRIP_TURNS - trip.turn;
  return (
    <>
      <p className="hint">{left ? `남은 날 ${left * 2}일` : foe ? '마지막 날입니다.' : '열흘이 지났습니다. 이제 돌아갈 시간입니다.'}</p>
      <Said who={foe && `${foe.icon} ${foe.name}`} text={trip.said} />
      <div className="choices">
        {foe
          ? foeChoices.map((c) => <ChoiceCard key={c.id} choice={c} onPick={() => onPick(c.id)} />)
          : roamChoices.map((c) => <ChoiceCard key={c.id} choice={!left && c.id !== 'home' ? { ...c, locked: '날이 다 됨' } : c} onPick={() => onPick(c.id)} />)}
      </div>
    </>
  );
}
