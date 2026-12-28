import { items, keepKinds, wearKinds } from './places';
import { isWorn, owns, sellPrice, whyNotWear, type Game, type Move } from './state';

const wearable = (kind: string) => wearKinds.some((k) => k === kind);

export default function Belongings({ game, act }: { game: Game; act: (m: Move) => void }) {
  return (
    <>
      <p className="hint">무기, 갑옷, 의상은 하나씩 입고 있어야 효과가 있습니다. 나머지는 가지고만 있어도 됩니다. 마지막 달에 입고 있는 것은 엔딩에도 영향을 줍니다.</p>
      {[...wearKinds, ...keepKinds].map((kind) => {
        const list = items.filter((i) => i.kind === kind && owns(game, i.id));
        if (!list.length && !wearable(kind)) return null;
        return (
          <section key={kind} className="belongings">
            <h3>{kind}</h3>
            {!list.length && <p className="hint">{kind === '의상' ? '평상복뿐입니다.' : '가진 것이 없습니다.'}</p>}
            {list.map((i) => {
              const worn = isWorn(game, i.id);
              const young = whyNotWear(game, i.id);
              return (
                <div className={`owned ${worn ? 'worn' : ''}`} key={i.id}>
                  <span className="icon" aria-hidden>{i.icon}</span>
                  <span className="text"><b>{i.label}</b><small>{i.about}</small></span>
                  <span className="actions">
                    {worn && <em>착용 중</em>}
                    {worn && <button type="button" aria-label={`${i.label} 벗기`} onClick={() => act({ type: 'takeOff', item: i.id })}>벗기</button>}
                    {!worn && i.sellable && <button type="button" aria-label={`${i.label} 팔기`} onClick={() => act({ type: 'sell', item: i.id })}>{sellPrice(i.id)}G에 팔기</button>}
                    {!worn && wearable(kind) && <button type="button" aria-label={`${i.label} 착용`} disabled={!!young} onClick={() => act({ type: 'wear', item: i.id })}>{young ?? '착용'}</button>}
                  </span>
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}
