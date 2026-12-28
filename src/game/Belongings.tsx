import { itemOf, wearSlots } from './places';
import { outgrown, sellPrice, type Game, type Move } from './state';

export default function Belongings({ game, act }: { game: Game; act: (m: Move) => void }) {
  return (
    <>
      <p className="hint">종류마다 하나씩 몸에 걸칠 수 있습니다. 지금은 팔아도 소지금이 늘지 않습니다.</p>
      {wearSlots.map((slot) => {
        const list = game.owned.filter((o) => itemOf(o.id).slot === slot);
        return (
          <section key={slot} className="belongings">
            <h3>{slot}</h3>
            {!list.length && <p className="hint">가진 것이 없습니다.</p>}
            {list.map(({ id, size }) => {
              const i = itemOf(id);
              const worn = game.worn[slot] === id;
              const small = outgrown(game, id);
              return (
                <div className={`owned ${worn ? 'worn' : ''}`} key={id}>
                  <span className="icon" aria-hidden>{i.icon}</span>
                  <span className="text"><b>{i.label}{size && ` ${size}호`}</b><small>{small ? '사이즈가 작아 입을 수 없습니다' : i.about}</small></span>
                  <span className="actions">
                    {worn
                      ? <><em>착용 중</em>{slot !== '옷' && <button type="button" aria-label={`${i.label} 벗기`} onClick={() => act({ type: 'takeOff', item: id })}>벗기</button>}</>
                      : (
                        <>
                          <button type="button" aria-label={`${i.label} 팔기`} onClick={() => act({ type: 'sell', item: id })}>{sellPrice(id)}G에 팔기</button>
                          <button type="button" aria-label={`${i.label} 착용`} disabled={small} onClick={() => act({ type: 'wear', item: id })}>착용</button>
                        </>
                      )}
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
