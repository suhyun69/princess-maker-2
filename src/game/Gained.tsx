import type { Gains } from './engine';
import { josa, noteText } from './events';
import { changesText } from './state';

/** 달라진 것을 한 줄로 */
export const gainsText = ({ gold, changes, items }: Gains) =>
  [gold ? `${gold > 0 ? '+' : '−'}${Math.abs(gold).toLocaleString()}G` : '', ...changesText(changes), ...items.map((n) => josa(`${n}을(를) 얻음`))].filter(Boolean).join(', ');

export default function Gained({ of }: { of: Gains }) {
  return (
    <>
      {of.notes.map((n) => <p key={n}>{noteText[n]}</p>)}
      <p className="hint">{gainsText(of) || '달라진 것이 없습니다.'}</p>
    </>
  );
}
