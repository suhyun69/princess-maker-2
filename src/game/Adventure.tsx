import ChoiceCard from './ChoiceCard';
import { goalId, goalOf, regionOf, regions, stroll } from './events';
import Gained from './Gained';
import Said from './Said';
import { BACK, goalsIn, HOME, type Game, type Trip } from './state';

const percent = (n: number) => `${Math.round(n * 100)}%`;

export default function Adventure({ game, trip, onPick }: { game: Game; trip: Trip; onPick: (choice: string) => void }) {
  const region = regionOf(trip.region);
  if (!region) {
    const { 무기, 갑옷 } = game.sim.worn;
    return (
      <>
        <p className="hint">어디로 떠날까요? 무기: <b>{무기 ?? '없음'}</b>, 갑옷: <b>{갑옷 ?? '없음'}</b></p>
        <div className="choices">{regions.map((r) => <ChoiceCard key={r.id} choice={r} onPick={() => onPick(r.id)} />)}</div>
      </>
    );
  }
  if (trip.result) {
    return (
      <>
        <Said who={trip.result.win ? undefined : '실패'} text={trip.result.text ?? null} />
        <Gained of={trip.result} />
        <div className="actions"><button type="button" className="primary" onClick={() => onPick(HOME)}>집으로 돌아간다</button></div>
      </>
    );
  }
  return (
    <>
      <p className="hint">{region.arrive} 열흘 동안 한 가지를 할 수 있습니다. 숫자는 성공할 확률입니다.</p>
      <div className="choices">
        {goalsIn(game, region.id).map((t) => <ChoiceCard key={goalId(t)} choice={{ ...goalOf(t), id: goalId(t), note: percent(t.chance) }} onPick={() => onPick(goalId(t))} />)}
        <ChoiceCard choice={stroll} onPick={() => onPick(stroll.id)} />
      </div>
      <div className="actions"><button type="button" onClick={() => onPick(BACK)}>다른 지역 고르기</button></div>
    </>
  );
}
