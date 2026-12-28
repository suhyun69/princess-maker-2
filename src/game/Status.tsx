import { TIES_MAX } from '../castle';
import { reputationSkills, reputations, stats } from '../stats';
import { tiesTotal } from './engine';
import { wearKinds } from './places';
import { bodyOf, conditionNow, type Game } from './state';

const skills = Object.values(reputationSkills).flat();
const groups: [string, string[]][] = [
  ['평가', reputations],
  ['기본 능력치', stats.filter((s) => !skills.includes(s))],
  ...Object.entries(reputationSkills).map(([r, list]): [string, string[]] => [r.replace('평가', ' 기술'), list]),
];

export default function Status({ game }: { game: Game }) {
  const body = bodyOf(game);
  const { heroine: h, sim } = game;
  const { sick, bad } = conditionNow(game);
  const list = (rows: [string, string | number][]) => (
    <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  );
  return (
    <div className="status-grid">
      <section><h3>프로필</h3>{list([['이름', h.name], ['생일', `${h.birthMonth}월 ${h.birthDay}일`], ['혈액형', `${h.blood}형`], ['상태', [sick && '질병', bad && '불량'].filter(Boolean).join(', ') || '건강'], ['인맥', `${tiesTotal(sim.ties)}/${TIES_MAX}`]])}</section>
      <section><h3>신체</h3>{list([['키', `${body.height}cm`], ['몸무게', `${body.weight}kg`], ['체형', body.shape]])}</section>
      <section><h3>착용</h3>{list(wearKinds.map((k) => [k, sim.worn[k] ?? (k === '의상' ? '평상복' : '없음')]))}</section>
      {groups.map(([title, names]) => <section key={title}><h3>{title}</h3>{list(names.map((n) => [n, Math.floor(game.stats[n])]))}</section>)}
    </div>
  );
}
