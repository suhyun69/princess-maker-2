import type { Blow, Clash } from '../../wiki/시뮬레이션/실행/battle.mjs';
import { josa } from './events';

const ends: Record<string, string> = {
  쓰러뜨림: '을(를) 쓰러뜨렸습니다.', 달아남: '이(가) 겁을 먹고 달아났습니다.', 쓰러짐: '에게 졌습니다.', 물러남: '에게서 물러났습니다.', 대화: '와(과) 말이 통해 싸우지 않았습니다.', 숨음: '의 눈을 피해 지나갔습니다.',
};
const endOf = ({ foe, how, win }: Clash) => josa(how === '판정' ? `${foe}와(과) 승부가 나지 않아 판정으로 ${win ? '이겼습니다.' : '졌습니다.'}` : foe + ends[how]);
const blowOf = (foe: string, [mine, magic, damage, critical]: Blow) =>
  `${mine ? '딸' : foe}의 ${magic ? '마법' : '공격'}: ${damage ? `${critical ? '일격! ' : ''}피해 ${damage}` : '빗나감'}`;

/** 싸운 기록. 한 번의 싸움을 한 줄로 보여 주고, 펼치면 주고받은 공격이 나온다. */
export default function Fights({ list = [] }: { list?: Clash[] }) {
  return (
    <>
      {list.map((c, i) => (c.log.length ? (
        <details className="fight" key={i}>
          <summary>{c.win ? '⚔️' : '💫'} {endOf(c)}</summary>
          <ol>{c.log.map((b, k) => <li key={k} className={b[0] ? 'mine' : ''}>{blowOf(c.foe, b)}</li>)}</ol>
        </details>
      ) : <p className="hint" key={i}>👣 {endOf(c)}</p>))}
    </>
  );
}
