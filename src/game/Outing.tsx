import { useState } from 'react';
import ChoiceCard from './ChoiceCard';
import { itemOf, items, people, shops, talks, topics, wearKinds, type Item, type Talk } from './places';
import Said from './Said';
import { allowance, costOfUse, isAway, isFestival, metThisMonth, whyNotTalk, whyNotUse, priceOf, TALK_TO, tiesWith, lacksToMeet, whyNotBuy, type Game, type Move } from './state';

type Props = { game: Game; act: (m: Move) => void };
type Place = Props & { at: string | null; onEnter: (id: string) => void };

const price = (n: number) => `${Math.ceil(n - 1e-6).toLocaleString()}G`;
const replyOf = (t: Talk, month: number) => t.replies[month % t.replies.length];
const NEXT_MONTH = '다음 달에';
const AWAY = '딸이 집에 없음';
/** 돈이 모자라면 값도 함께 보여 준다. */
const whyNot = (game: Game, i: Item) => { const why = whyNotBuy(game, i.id); return why === '소지금 부족' ? `${price(priceOf(game, i.id))} 부족` : why; };

export function TalkRoom({ game, act }: Props) {
  const last = metThisMonth(game, 'talk', TALK_TO);
  return (
    <>
      <p className="hint">{last ? '이번 달에는 이야기를 나눴습니다. 다음 달에 다시 말을 걸 수 있습니다.' : '한 달에 한 번, 어떻게 말을 걸까요?'} 지금 아버지와의 관계는 {Math.round(game.sim.father)}입니다.</p>
      <div className="choices">
        {talks.map((t) => (
          <ChoiceCard
            key={t.id} selected={last?.choice === t.id} choice={{ ...t, note: t.id === 'allowance' ? price(allowance(game)) : undefined, locked: isAway(game) ? AWAY : last ? (last.choice !== t.id ? NEXT_MONTH : undefined) : whyNotTalk(game, t.id) }}
            onPick={() => act({ type: 'meet', place: 'talk', who: TALK_TO, choice: t.id })}
          />
        ))}
      </div>
      <Said who={game.heroine.name} text={last ? replyOf(talks.find((t) => t.id === last.choice)!, game.month) : null} />
      {last?.got && <p className="hint">{last.got}</p>}
    </>
  );
}

export function Castle({ game, act, at, onEnter }: Place) {
  const last = metThisMonth(game, 'castle', at ?? '');
  const who = people.find((p) => p.id === at);
  if (!who) {
    return (
      <>
        <p className="hint">{isFestival(game) ? '수확제가 열리는 동안에는 성문이 닫혀 있습니다.' : last ? '이번 달의 만남을 마쳤습니다. 다음 달에 다시 찾아올 수 있습니다.' : '한 달에 한 명만 만날 수 있습니다. 누구를 만날까요?'} 지금 예의범절은 {Math.floor(game.stats.예의범절)}, 화술은 {Math.floor(game.stats.화술)}입니다. 인맥이 100 쌓일 때마다 교육비와 물건값이 5% 싸집니다.</p>
        <div className="choices">
          {people.map((p) => {
            const lacks = lacksToMeet(game, p.id);
            const state = last?.who === p.id ? { note: '만남' } : { note: tiesWith(game, p.id), locked: isAway(game) ? AWAY : lacks ?? (last || isFestival(game) ? NEXT_MONTH : undefined) };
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
      {last?.got && <p className="hint">{last.got}</p>}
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
        <div className="choices">{shops.filter((s) => !s.peddler || game.peddler).map((s) => <ChoiceCard key={s.id} choice={metThisMonth(game, 'town', s.id) ? { ...s, note: '다녀옴' } : s} onPick={() => { setBought(null); onEnter(s.id); }} />)}</div>
      </>
    );
  }
  const last = metThisMonth(game, 'town', shop.id);
  const used = last && shop.services?.find((s) => s.id === last.choice);
  return (
    <>
      <p className="hint">{shop.about}. {shop.services && (last ? '다음 달에 다시 이용할 수 있습니다. ' : '한 달에 한 번 이용할 수 있습니다. ')}</p>
      <div className="choices">
        {items.filter((i) => i.price && (shop.peddler ? i.peddler && game.peddler : !i.peddler && shop.sells?.includes(i.kind))).map((i) => (
          <ChoiceCard
            key={i.id} choice={{ ...i, note: price(priceOf(game, i.id)), locked: whyNot(game, i) }}
            onPick={() => { act({ type: 'buy', item: i.id }); setBought(i.label); }}
          />
        ))}
        {shop.services?.map((s) => (
          <ChoiceCard
            key={s.id} selected={last?.choice === s.id}
            choice={{ ...s, note: s.use ? price(costOfUse(game, s.use)) : '무료', locked: isAway(game) ? AWAY : last ? (last.choice !== s.id ? NEXT_MONTH : undefined) : s.use && whyNotUse(game, s.use) }}
            onPick={() => act({ type: 'meet', place: 'town', who: shop.id, choice: s.id })}
          />
        ))}
      </div>
      {used
        ? <><Said who={game.heroine.name} text={replyOf(used, game.month)} />{last.got && <p className="hint">{last.got}</p>}</>
        : <Said who="가게 주인" text={bought && `${bought}, 잘 고르셨어요. ${wearKinds.some((k) => k === itemOf(bought).kind) ? '소지품에서 착용해야 효과가 있습니다.' : '가지고만 있으면 됩니다.'}`} />}
    </>
  );
}
