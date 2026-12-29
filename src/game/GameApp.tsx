import { useEffect, useRef, useState, type ReactNode } from 'react';
import Adventure from './Adventure';
import Belongings from './Belongings';
import ChoiceCard from './ChoiceCard';
import { diets, menu, type MenuId } from './choices';
import EndingScreen from './EndingScreen';
import { contests, noteText, regionOf } from './events';
import Festival, { FestivalResult } from './Festival';
import heroineImage from './heroine.svg';
import { people, shops } from './places';
import { Castle, TalkRoom, Town } from './Outing';
import Progress from './Progress';
import Schedule from './Schedule';
import Setup from './Setup';
import { DEAD, HOME, dateOf, gainsText, isAway, isFestival, isOver, isPlanned, SLOTS, TOTAL_MONTHS, load, newGame, save, step, type Game, type Move } from './state';
import Status from './Status';
import './game.css';

/** playing: 한 달을 보여 주는 중. 무사수행을 떠나 있지 않다면 게임 상태는 이미 다음 달이다. */
type View = 'main' | MenuId | 'playing';

const titles: Partial<Record<View, string>> = { schedule: '이번 달 일정', status: '상태', health: '건강관리', talk: '대화', castle: '성', town: '마을', items: '소지품', playing: '한 달이 흐릅니다' };

function Restart({ onRestart }: { onRestart: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="quiet" onClick={() => setAsking(true)}>처음부터 다시</button>;
  return (
    <span className="ask" role="alert">지금까지의 기록이 지워집니다.
      <button type="button" className="quiet" onClick={onRestart}>지우고 다시</button>
      <button type="button" className="quiet" autoFocus onClick={() => setAsking(false)}>취소</button>
    </span>
  );
}

function Play({ game, act, onRestart, saved }: { game: Game; act: (m: Move) => void; onRestart: () => void; saved: boolean }) {
  const [{ view, at }, setPlace] = useState<{ view: View; at: string | null }>({ view: game.trip ? 'playing' : 'main', at: null });
  /** 일정을 몇 번째 칸까지 보여 줬는지 */
  const [shown, setShown] = useState(game.trip?.slot ?? 0);
  const setView = (next: View) => setPlace({ view: next, at: null });
  /** 성이나 마을에서 만난 사람·들른 가게 */
  const enter = (id: string) => setPlace({ view, at: id });
  const back = () => setPlace({ view: at ? view : 'main', at: null });
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    // 화면이 바뀌면 키보드와 화면 낭독기의 위치도 새 제목으로 옮긴다.
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [view, at, shown, game.trip?.region, !!game.trip?.result]);
  useEffect(() => {
    if (view === 'main' || view === 'playing') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') back(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, at]);

  const over = isOver(game);
  const { trip } = game;
  const festival = isFestival(game);
  const away = isAway(game);
  const date = dateOf(game, (view === 'playing' && !trip) || over ? game.month - 1 : game.month);
  const age = over && view !== 'playing' && game.month >= TOTAL_MONTHS ? 18 : date.age;
  const diet = diets.find((d) => d.id === game.sim.diet)!;

  const inside = at && [...people, ...shops, ...contests].find((x) => x.id === at)?.label;
  let title = inside || (titles[view] ?? `${game.heroine.name}의 방`);
  let body: ReactNode;
  if (view === 'playing') {
    const next = !over ? '다음 달로' : game.ending === DEAD ? '…' : '8년을 마치다';
    const report = game.report!;
    const done = () => setView('main');
    if (trip?.slot === shown) {
      title = regionOf(trip.region)?.label ?? '무사수행';
      // 집으로 돌아오면 남은 일정을 이어서 보여 준다.
      body = <Adventure game={game} trip={trip} onPick={(choice) => { act({ type: 'trip', choice }); if (choice === HOME) setShown(shown + 1); }} />;
    } else if (trip) {
      body = <Progress key={shown} plan={game.plan as string[]} report={report} from={shown} to={trip.slot} message="무사수행을 떠날 차례입니다." next="길을 떠난다" onDone={() => setShown(trip.slot)} />;
    } else if (game.history.at(-1)!.length) {
      body = <Progress key={shown} plan={game.history.at(-1)!} report={report} from={shown} to={SLOTS.length} message="이번 달 일정을 모두 마쳤습니다." next={next} onDone={done} />;
    } else if (!report.contest) {
      title = '빈 방';
      body = (
        <>
          <p>딸이 없는 한 달이 지나고, 늦은 밤 문 두드리는 소리가 들렸습니다. 딸이 돌아왔습니다.</p>
          {report.close && <p className="hint">달을 마치며: {gainsText(report.close) || '달라진 것 없음'}</p>}
          <div className="actions"><button type="button" className="primary" onClick={done}>{next}</button></div>
        </>
      );
    } else {
      title = '수확제';
      body = <FestivalResult joined={report.contest!} next={next} onDone={done} />;
    }
  }
  else if (over) {
    title = game.ending === DEAD ? '너무 이른 이별' : '열여덟 번째 생일';
    body = <EndingScreen game={game} />;
  } else if (view === 'schedule' && festival) {
    title = inside || '수확제';
    body = <Festival game={game} at={at} onEnter={enter} onJoin={(way) => { act({ type: 'festival', contest: at!, way }); setView('playing'); }} />;
  } else if (view === 'schedule' && away) {
    body = (
      <>
        <p className="hint">딸이 집을 나가 이달에는 일정을 보낼 수 없습니다.</p>
        <div className="actions"><button type="button" className="primary" onClick={() => { act({ type: 'month' }); setView('playing'); }}>딸을 기다린다</button></div>
      </>
    );
  } else if (view === 'schedule') body = <Schedule game={game} act={act} onGo={() => { act({ type: 'month' }); setShown(0); setView('playing'); }} />;
  else if (view === 'status') body = <Status game={game} />;
  else if (view === 'talk') body = <TalkRoom game={game} act={act} />;
  else if (view === 'castle') body = <Castle game={game} act={act} at={at} onEnter={enter} />;
  else if (view === 'town') body = <Town game={game} act={act} at={at} onEnter={enter} />;
  else if (view === 'items') body = <Belongings game={game} act={act} />;
  else if (view === 'health') {
    body = (
      <>
        <p className="hint">정한 식단은 바꿀 때까지 매달 이어지고, 식비는 달이 끝날 때 냅니다. 체력이 15보다 낮으면 저절로 든든하게 먹입니다. 살이 너무 찌면 매력이 줄고 드레스가 맞지 않습니다.</p>
        <div className="choices">{diets.map((d) => <ChoiceCard key={d.id} choice={d} selected={d.id === game.sim.diet} onPick={() => act({ type: 'diet', diet: d.id })} />)}</div>
      </>
    );
  } else {
    body = (
      <>
        {game.news.map((n) => <p key={n}>{noteText[n]}</p>)}
        {game.peddler && <p>🐪 행상인이 찾아왔습니다. 이번 달에만 마을에 머뭅니다.</p>}
        {game.month === TOTAL_MONTHS - 1 && <p>마지막 달입니다. 이달이 끝날 때 입고 있는 것도 엔딩에 영향을 줍니다.</p>}
        <p className="hint">{festival ? '수확제가 열리는 달입니다!' : away ? '딸이 집에 없습니다. 일정에서 한 달을 기다려 주세요.' : isPlanned(game) ? '이번 달 일정이 정해졌습니다. 일정에서 한 달을 시작하세요.' : '무엇을 할까요?'}</p>
        <div className="choices">{menu.map((m) => <ChoiceCard key={m.id} choice={festival && m.id === 'schedule' ? { ...m, label: '수확제', icon: '🎪', about: '올해 축제에서 할 일을 정한다' } : m} onPick={() => setView(m.id)} />)}</div>
      </>
    );
  }
  return (
    <div className="room">
      <header className="window topbar">
        <b>{date.year}년째 {date.month}월</b>
        <span>{game.heroine.name} · {age}세</span>
        <span>소지금 <b>{Math.floor(game.sim.gold).toLocaleString()}G</b></span>
        <span className="diet">식단 {diet.label.replace(' 먹인다', '')}</span>
      </header>
      <figure className="portrait"><img src={heroineImage} alt={game.heroine.name} /></figure>
      <main className="window panel">
        <div className="panel-head">
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          {view !== 'main' && view !== 'playing' && <button type="button" onClick={back}>돌아가기</button>}
        </div>
        {body}
        {view === 'main' && (
          <footer>
            <small>{saved ? '자동으로 저장됩니다.' : '이 브라우저에 저장할 수 없습니다. 창을 닫으면 기록이 사라집니다.'}</small>
            <Restart onRestart={onRestart} />
          </footer>
        )}
      </main>
    </div>
  );
}

export default function GameApp() {
  const [game, setGame] = useState(load);
  const [saved, setSaved] = useState(true);
  useEffect(() => { setSaved(save(game)); }, [game]);
  return (
    <div className="game">
      {game
        ? <Play game={game} saved={saved} act={(m) => setGame((g) => g && step(g, m))} onRestart={() => setGame(null)} />
        : <Setup onStart={(h) => setGame(newGame(h))} />}
    </div>
  );
}
