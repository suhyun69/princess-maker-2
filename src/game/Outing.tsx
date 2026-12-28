import { useState } from 'react';
import ChoiceCard from './ChoiceCard';
import { items, people, shops, talks, topics, type Talk } from './places';
import Said from './Said';
import { metThisMonth, TALK_TO, lacksToMeet, whyNotBuy, type Game, type Move } from './state';
import { canPay, CASTLE_LOCKS } from './effects';

type Props = { game: Game; act: (m: Move) => void };
type Place = Props & { at: string | null; onEnter: (id: string) => void };

const price = (n: number) => (n ? `${n.toLocaleString()}G` : undefined);
const replyOf = (t: Talk, month: number) => t.replies[month % t.replies.length];
const NEXT_MONTH = '다음 달에';

export function TalkRoom({ game, act }: Props) {
  const last = metThisMonth(game, 'talk', TALK_TO);
  return (
    <>
      <p className="hint">{last ? '이번 달에는 이야기를 나눴습니다. 다음 달에 다시 말을 걸 수 있습니다.' : '한 달에 한 번, 어떻게 말을 걸까요?'}</p>
      <div className="choices">
        {talks.map((t) => (
          <ChoiceCard
            key={t.id} selected={last?.choice === t.id} choice={last && last.choice !== t.id ? { ...t, locked: NEXT_MONTH } : t}
            onPick={() => act({ type: 'meet', place: 'talk', who: TALK_TO, choice: t.id })}
          />
        ))}
      </div>
      <Said who={game.heroine.name} text={last ? replyOf(talks.find((t) => t.id === last.choice)!, game.month) : null} />
    </>
  );
}

export function Castle({ game, act, at, onEnter }: Place) {
  const last = metThisMonth(game, 'castle', at ?? '');
  const who = people.find((p) => p.id === at);
  if (!who) {
    return (
      <>
        <p className="hint">{last ? '이번 달의 만남을 마쳤습니다. 다음 달에 다시 찾아올 수 있습니다.' : '한 달에 한 명만 만날 수 있습니다. 누구를 만날까요?'} 지금 예의범절은 {Math.floor(game.stats.예의범절)}, 화술은 {Math.floor(game.stats.화술)}입니다.{!CASTLE_LOCKS && ' 능력치가 아직 오르지 않아, 지금은 조건과 관계없이 만날 수 있습니다.'}</p>
        <div className="choices">
          {people.map((p) => {
            const lacks = lacksToMeet(game, p.id);
            const state = last?.who === p.id ? { note: '만남' } : { note: lacks, locked: (CASTLE_LOCKS ? lacks : undefined) ?? (last && NEXT_MONTH) };
            return <ChoiceCard key={p.id} choice={{ ...p, ...state }} onPick={() => onEnter(p.id)} />;
          })}
        </div>
      </>
    );
  }
  return (
    <>
      <p className="hint">{last ? '이번 달의 만남을 마쳤습니다.' : `${who.about}. 어떻게 할까요?`}</p>
      <div className="choices">
        {topics.map((t) => (
          <ChoiceCard
            key={t.id} selected={last?.choice === t.id} choice={last && last.choice !== t.id ? { ...t, locked: NEXT_MONTH } : t}
            onPick={() => act({ type: 'meet', place: 'castle', who: who.id, choice: t.id })}
          />
        ))}
      </div>
      <Said who={who.label} text={last ? who[last.choice as 'greeting' | 'story'] : null} />
    </>
  );
}

export function Town({ game, act, at, onEnter }: Place) {
  const [bought, setBought] = useState<string | null>(null);
  const shop = shops.find((s) => s.id === at);
  if (!shop) {
    return (
      <>
        <p className="hint">어디로 갈까요?</p>
        <div className="choices">{shops.map((s) => <ChoiceCard key={s.id} choice={metThisMonth(game, 'town', s.id) ? { ...s, note: '다녀옴' } : s} onPick={() => { setBought(null); onEnter(s.id); }} />)}</div>
      </>
    );
  }
  const last = metThisMonth(game, 'town', shop.id);
  const used = last && shop.services?.find((s) => s.id === last.choice);
  return (
    <>
      <p className="hint">{shop.about}. {shop.services && (last ? '다음 달에 다시 이용할 수 있습니다. ' : '한 달에 한 번 이용할 수 있습니다. ')}지금은 값만 표시되고 소지금은 줄지 않습니다.</p>
      <div className="choices">
        {shop.sells && items.filter((i) => shop.sells!.includes(i.slot)).map((i) => (
          <ChoiceCard
            key={i.id} choice={{ ...i, note: price(i.price), locked: whyNotBuy(game, i.id) }}
            onPick={() => { act({ type: 'buy', item: i.id }); setBought(i.label); }}
          />
        ))}
        {shop.services?.map((s) => (
          <ChoiceCard
            key={s.id} selected={last?.choice === s.id}
            choice={{ ...s, note: price(s.price), locked: last ? (last.choice === s.id ? undefined : NEXT_MONTH) : canPay(game, s.price) ? undefined : '소지금 부족' }}
            onPick={() => act({ type: 'meet', place: 'town', who: shop.id, choice: s.id })}
          />
        ))}
      </div>
      {used
        ? <Said who={game.heroine.name} text={replyOf(used, game.month)} />
        : <Said who="가게 주인" text={bought && `${bought}, 잘 고르셨어요. 소지품에서 착용할 수 있습니다.`} />}
    </>
  );
}
