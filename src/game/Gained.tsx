import type { Gains } from './engine';
import { noteText } from './events';
import Fights from './Fights';
import { gainsText } from './state';

export default function Gained({ of }: { of: Gains }) {
  return (
    <>
      <Fights list={of.fights} />
      {of.notes.map((n) => <p key={n}>{noteText[n]}</p>)}
      <p className="hint">{gainsText(of) || '달라진 것이 없습니다.'}</p>
    </>
  );
}
