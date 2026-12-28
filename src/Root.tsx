import { useSyncExternalStore } from 'react';
import App from './App';
import GameApp from './game/GameApp';
import Studio from './studio/Studio';

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

export default function Root() {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  const page = hash === '#flow' || hash === '#game' ? hash : '#studio';
  const current = (h: string) => (h === page ? 'page' as const : undefined);
  return (
    <div className="app">
      <nav className="app-nav">
        <a href="#studio" aria-current={current('#studio')}>밸런싱 스튜디오</a>
        <a href="#flow" aria-current={current('#flow')}>엔딩 흐름도</a>
        <a href="#game" aria-current={current('#game')}>게임</a>
      </nav>
      <div className="app-view">{page === '#game' ? <GameApp /> : page === '#flow' ? <App /> : <Studio />}</div>
    </div>
  );
}
