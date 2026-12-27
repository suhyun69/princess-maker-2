import { useSyncExternalStore } from 'react';
import App from './App';
import Studio from './studio/Studio';

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

export default function Root() {
  const flow = useSyncExternalStore(subscribe, () => location.hash) === '#flow';
  return (
    <div className="app">
      <nav className="app-nav">
        <a href="#studio" aria-current={flow ? undefined : 'page'}>밸런싱 스튜디오</a>
        <a href="#flow" aria-current={flow ? 'page' : undefined}>엔딩 흐름도</a>
      </nav>
      <div className="app-view">{flow ? <App /> : <Studio />}</div>
    </div>
  );
}
