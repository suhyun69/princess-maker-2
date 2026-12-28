import type { Choice } from './choices';

export default function ChoiceCard({ choice, selected, onPick }: { choice: Choice; selected?: boolean; onPick: () => void }) {
  return (
    <button type="button" className="choice" disabled={!!choice.locked} aria-pressed={selected} onClick={onPick}>
      <span className="icon" aria-hidden>{choice.icon}</span>
      <span className="text"><b>{choice.label}</b><small>{choice.about}</small></span>
      {(choice.locked ?? choice.note) && <em>{choice.locked ?? choice.note}</em>}
    </button>
  );
}
