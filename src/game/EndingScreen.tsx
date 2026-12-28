import { endingGroups } from '../endings';
import { reputations } from '../stats';
import { gradeOf } from '../studio/judge';
import { josa } from './events';
import { DEAD, type Game } from './state';

/** 딸이 주인공인 화면이라 몇몇 엔딩은 이름을 돌려 말한다. 판정은 그대로다. */
const names: Record<string, string> = { K02: '암흑가의 여왕', K05: '뒷골목의 명사', K07: '뒷골목의 떠돌이' };
const stories: Record<string, string> = {
  karma: '빛이 드는 길에서 멀리 벗어났지만, 스스로 고른 길이라고 말합니다.',
  art: '사람들은 딸의 작품 앞에서 걸음을 멈추고, 딸은 다음 작품을 떠올립니다.',
  multi: '무엇 하나 치우치지 않게 자란 딸을, 온 나라가 믿고 의지합니다.',
  full: '성실하게 일해 온 곳에서 한 사람 몫을 해내는 어른이 되었습니다.',
  part: '아직은 서툴지만, 하루하루 배우며 자기 자리를 찾아가고 있습니다.',
  fighter: '손에 익은 검과 함께, 지키고 싶은 것을 지키며 살아갑니다.',
  magic: '손끝에 깃든 빛으로 사람들을 놀라게 합니다.',
  social: '단정한 말씨와 몸가짐으로 많은 사람의 마음을 얻었습니다.',
  house: '집 안 구석구석에 딸의 손길이 닿아 있습니다. 새로운 생활을 차근차근 준비합니다.',
};

export default function EndingScreen({ game }: { game: Game }) {
  const { ending, stats, heroine } = game;
  if (ending === DEAD) return <p>{josa(`${heroine.name}은(는)`)} 깊은 병을 이기지 못하고 먼 길을 떠났습니다. 지친 날에는 쉬게 해 주었더라면 하고, 아버지는 오래도록 생각합니다.</p>;
  const group = endingGroups.find((g) => g.endings.some((e) => e.id === ending))!;
  const found = group.endings.find((e) => e.id === ending)!;
  return (
    <>
      <p className="ending"><small>{group.label}</small><b>{names[found.id] ?? found.name}</b></p>
      <p>{stories[group.key]}</p>
      <dl>{reputations.map((r) => <div key={r}><dt>{r}</dt><dd>{Math.floor(stats[r])} ({gradeOf(stats[r])})</dd></div>)}</dl>
    </>
  );
}
