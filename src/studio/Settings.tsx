import { useEffect, useState } from 'react';
import { courtiers, HARP, jester, prince, TIES_MAX, TIES_START } from '../castle';
import { allStats, defaultConfig, playerTypes, REST, type Config, type LifeConfig, type PlayerConfig, type Rules, type WorldConfig } from './config';
import type { Result } from './simulate';

type Update = (change: (draft: Config) => void) => void;

export function NumberField({ label, hideLabel, unit, value, base, onChange, min, max, step = 1 }: {
  label: string; hideLabel?: boolean; unit?: string; value: number; base?: number; onChange: (n: number) => void;
  min?: number; max?: number; step?: number;
}) {
  // '-'처럼 아직 숫자가 아닌 입력 도중의 글자를 지우지 않도록 글자를 따로 들고 있는다.
  const [text, setText] = useState(String(value));
  useEffect(() => { setText((t) => (Number(t) === value && t !== '' ? t : String(value))); }, [value]);
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return (
    <label className={`field ${base !== undefined && base !== value ? 'changed' : ''}`} title={base !== undefined && base !== value ? `기본값 ${base}` : undefined}>
      {!hideLabel && <span>{label}</span>}
      <input
        aria-label={hideLabel ? label : undefined}
        type="number" value={text} min={min} max={max} step={step}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value !== '' && Number.isFinite(e.target.valueAsNumber)) onChange(clamp(e.target.valueAsNumber));
        }}
        onBlur={() => setText(String(value))}
      />
      {unit && <em>{unit}</em>}
    </label>
  );
}

const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

function ActionCard({ name, config, update, result }: { name: string; config: Config; update: Update; result: Result | null }) {
  const action = config.actions[name];
  const base = defaultConfig.actions[name];
  const used = result?.actions[name];
  const total = result ? Object.values(result.actions).reduce((sum, a) => sum + a.tries, 0) : 0;
  const set = (change: (a: Config['actions'][string]) => void) => update((d) => change(d.actions[name]));
  return (
    <div className="action-card">
      <div className="action-head">
        <b>{name}</b>
        {used && <small>선택 {percent(used.tries / (total || 1))}{name !== REST && used.tries > 0 && ` · 성공 ${percent(used.wins / used.tries)}`}</small>}
      </div>
      <div className="fields">
        {Object.entries(action.effects).map(([stat, n]) => (
          <div className="effect" key={stat}>
            <NumberField label={stat} value={n} base={base.effects[stat] ?? 0} onChange={(x) => set((a) => { a.effects[stat] = x; })} />
            <button type="button" aria-label={`${name}의 ${stat} 효과 빼기`} onClick={() => set((a) => { delete a.effects[stat]; })}>×</button>
          </div>
        ))}
        <NumberField label="스트레스" value={action.stress} base={base.stress} onChange={(x) => set((a) => { a.stress = x; })} />
        {name !== REST && <NumberField label={action.gold < 0 || base.gold < 0 ? '하루 수업료' : '하루 일당'} unit="G" value={action.gold} base={base.gold} onChange={(x) => set((a) => { a.gold = x; })} />}
        {action.jobWeight !== undefined && (
          <NumberField label="이력 가중치" min={0} step={0.1} value={action.jobWeight} base={base.jobWeight} onChange={(x) => set((a) => { a.jobWeight = x; })} />
        )}
        {action.age !== undefined && (
          <NumberField label="가능한 나이" unit="세" min={10} value={action.age} base={base.age} onChange={(x) => set((a) => { a.age = x; })} />
        )}
        {Object.entries(action.need ?? {}).map(([stat, n]) => (
          <NumberField key={`최소 ${stat}`} label={`${stat} ≥`} min={0} value={n} base={base.need?.[stat]} onChange={(x) => set((a) => { a.need![stat] = x; })} />
        ))}
        <select
          value="" aria-label={`${name}에 효과 추가`}
          onChange={(e) => set((a) => { a.effects[e.target.value] = 1; })}
        >
          <option value="">+ 효과</option>
          {allStats.filter((s) => s !== '스트레스' && !(s in action.effects)).map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
    </div>
  );
}

type RuleField = [key: keyof Rules, label: string, unit: string, min: number, max?: number, step?: number];
const ruleGroups: { title: string; note: string; fields: RuleField[] }[] = [
  {
    title: '스트레스', note: '행동 한 칸은 열흘이고 하루마다 성공을 가립니다. 스트레스가 기준을 넘으면, 넘은 만큼 성공률이 떨어집니다. 교육은 성공한 날만큼 배우고, 근무는 성공한 날만 일당을 받습니다. 열흘을 모두 성공하면 일당이 1.5배입니다. 근무는 최소 능력치도 넘어야 하고, 그 여유가 스트레스에 견주어 모자라면 모자란 만큼 더 실패합니다.',
    fields: [
      ['stressFrom', '감점 시작 스트레스', '', 0], ['stressPenalty', '1마다 떨어지는 성공률', '%p', 0, 100, 0.1],
      ['minSuccess', '최소 성공률', '%', 0, 100], ['needStress', '스트레스 1마다 필요한 능력치 여유', '', 0, undefined, 0.1],
    ],
  },
  {
    title: '질병·사망', note: '질병지수 = 스트레스 − 체력. 사망은 달이 바뀔 때 판정합니다.',
    fields: [
      ['sickFrom', '질병이 되는 질병지수', '', 1], ['sickPenalty', '질병일 때 성공률 감소', '%p', 0, 100],
      ['deathFrom', '사망 위험 질병지수', '', 1], ['deathChance', '한 달 사망 확률', '%', 0, 100],
    ],
  },
  {
    title: '불량', note: '비행지수 = 스트레스 − (도덕성과 신앙심 중 큰 값). 근무에만 영향을 줍니다. 더 크게 비뚤어졌을 때의 값은 생활 탭에 있습니다.',
    fields: [['badFrom', '불량이 되는 비행지수', '', 1], ['badPenalty', '불량일 때 근무가 실패하는 비율', '%', 0, 100]],
  },
  {
    title: '성장', note: '평가는 해당 기술 3개의 합에 배율을 곱한 값입니다. 덜 오르는 정도가 0이면 늘 같은 양이 오르고, 1이면 기술이 50일 때 절반만 오릅니다. 평가 상한을 420으로 두면 S등급(421)은 이벤트나 아이템 보너스가 있어야 합니다. 만능 계열만 등급 기준을 따로 둡니다.',
    fields: [
      ['growth', '능력치 증가 배율', '배', 0, 100, 0.1], ['slowdown', '기술이 높을수록 덜 오르는 정도', '', 0, 5, 0.1], ['reputationRate', '평가 배율', '배', 0, 100, 0.01],
      ['reputationCap', '행동만으로 얻는 평가 상한', '', 1], ['evenS', '만능 계열이 S등급이 되는 평가', '', 0],
      ['evenA', '만능 계열이 A등급이 되는 평가', '', 0],
      ['evenB', '만능 계열이 B등급이 되는 평가', '', 0],
      ['evenC', '만능 계열이 C등급이 되는 평가', '', 0],
      ['talentSpread', '타고난 기술 성장 차이(±)', '%', 0, 100, 5],
      ['basicMax', '기본 능력치 상한', '', 1], ['skillMax', '기술 상한', '', 1],
    ],
  },
  {
    title: '진행', note: '전체 기간은 수확제를 뺀 88개월입니다. 한 달에 세 번이면 모두 264번 행동합니다.',
    fields: [
      ['actionsPerMonth', '한 달 행동 수', '회', 1, 5], ['startGold', '시작 소지금', 'G', 0, undefined, 50],
      ['jobScoreMin', '취업에 필요한 근무 이력 점수', '점', 0],
    ],
  },
];

const habits: [key: Exclude<keyof PlayerConfig, 'shares'>, label: string, min: number, step: number, hint: string][] = [
  ['focus', '집중도', 0, 1, '목표에 맞는 행동을 다른 행동보다 몇 배 더 고르는지'],
  ['variety', '취향 차이', 0, 0.1, '같은 유형 안에서 사람마다 다르게 고르는 정도. 0이면 모두 같다'],
  ['restAt', '쉬기 시작하는 스트레스', 0, 5, '이 값부터 다음 행동으로 휴식을 고른다'],
  ['restSpread', '쉬는 기준의 개인차(±)', 0, 5, ''],
  ['slip', '노리는 플레이어의 실수(%)', 0, 5, '특정 엔딩을 노릴 때 목표와 상관없는 행동을 하는 비율. 엔딩 난이도에만 쓴다'],
];

const tabs = ['행동', '왕궁', '이벤트', '생활', '규칙', '시작값', '플레이어'] as const;

type WorldField = [key: keyof WorldConfig, label: string, unit: string, min: number, max?: number];
const worldGroups: { title: string; note: string; fields: WorldField[] }[] = [
  {
    title: '아이템·이벤트', note: '아이템의 효과와 얻는 방법은 위키를 따릅니다. 0이면 행동과 왕궁만 계산합니다. 보너스 상한은 아이템·이벤트로 얻는 평가를 평가마다 얼마까지 셀지입니다.',
    fields: [
      ['use', '사용(1) / 끄기(0)', '', 0, 1], ['bonusCap', '평가 보너스 상한', '', 0], ['stack', '같은 소지 아이템이 겹치는 수', '개', 1],
      ['discount', '인맥 100마다 할인', '%', 0, 10], ['reserve', '물건을 살 때 남기는 돈', 'G', 0], ['grant', '1월의 하사금', 'G', 0],
    ],
  },
  {
    title: '무사수행', note: '행동 한 칸을 쓰고 스트레스는 쌓이지 않습니다. 몬스터의 능력치와 싸우는 순서는 위키를 따르고, 현상범 세 명의 능력치만 가정입니다.',
    fields: [
      ['foe', '상대의 체력·공격력', '배', 0], ['cast', '마법 한 번의 마법력', '', 1], ['crit', '딸의 일격 확률', '%', 0, 100],
      ['dare', '떠나는 최소 승률', '%', 5, 95], ['trip', '유형별 플레이어가 떠나는 비율', '%', 0, 100],
      ['yearly', '요정·엘프·마왕을 만나는 횟수(한 해)', '번', 0], ['devil', '마왕이 올려 주는 양', '', 0], ['rich', '돈을 더 벌지 않는 소지금', 'G', 0],
    ],
  },
  {
    title: '수확제', note: '해마다 10월 한 달 동안 열리고, 대회 하나에 나갑니다. 요리는 요리×감수성÷100×운, 댄스는 매력×운 + 예술×운 + 장관 인맥이 기준을 넘으면 우승합니다. 운은 0.7~1.3입니다. 예술제는 가장 잘된 그림을 그릴 때의 예술로 미술 강사와 겨루고, 무술은 라이벌과 턴을 주고받으며 네 번 잇달아 이겨야 합니다.',
    fields: [
      ['cookLine', '요리대회 기준', '', 0], ['danceLine', '댄스대회 기준', '', 0], ['artLine', '미술 강사의 최고점', '', 0],
      ['fightRep', '무술 우승 평가 +', '', 0], ['cookRep', '요리 우승 가사평가 +', '', 0], ['danceRep', '댄스 우승 사교평가 +', '', 0], ['artRep', '예술제 우승 사교평가 +', '', 0],
      ['grace', '우승할 때 기품 +', '', 0], ['prize', '무술·요리·댄스 상금', 'G', 0], ['artPrize', '예술제 상금', 'G', 0], ['fightPrize', '무술 1승 상금(최대)', 'G', 0],
    ],
  },
];

type LifeField = [key: keyof LifeConfig, label: string, unit: string, min: number, max?: number, step?: number];
const lifeGroups: { title: string; note: string; fields: LifeField[] }[] = [
  {
    title: '돈', note: '일당과 수업료는 위키의 네 단계를 따릅니다. 일당은 근무한 날, 수업료와 배우는 양은 배운 횟수에 따라 달라집니다. 수업료 배율이 1이면 원작의 하루 수업료를 열흘 치 냅니다.',
    fields: [['tuition', '수업료 배율', '배', 0, undefined, 0.05], ['spree', '불량일 때 멋대로 쓰는 돈', 'G', 0]],
  },
  {
    title: '식단과 휴식', note: '식단·휴식·대화·시설의 효과는 위키를 따릅니다. 휴식으로 풀리는 스트레스는 행동 탭의 휴식 값에 비례합니다.',
    fields: [['pocket', '용돈으로 풀리는 스트레스', '', 0], ['healthy', '든든하게 먹이는 체력 기준', '', 0], ['care', '플레이어가 생활을 챙기는 비율', '%', 0, 100]],
  },
  {
    title: '불량과 가출', note: '감수성이 기본 능력치 가운데 가장 높거나 비행지수가 높으면 가출할 수 있습니다. 가출한 달에는 행동하지 못합니다.',
    fields: [
      ['heavyFrom', '크게 비뚤어진 비행지수', '', 1], ['badHeavy', '크게 비뚤어졌을 때 근무 실패', '%', 0, 100], ['barFrom', '근무를 가려 받는 비행지수', '', 1],
      ['runSense', '감수성이 가장 높을 때 가출', '%', 0, 100], ['runBad', '비행지수가 높을 때 가출', '%', 0, 100],
    ],
  },
];

function CastleSettings({ config, update, result }: { config: Config; update: Update; result: Result | null }) {
  const { castle } = config;
  const base = defaultConfig.castle;
  const visits = (name: string) => result && <small>플레이어당 {(result.castle.people[name].visits / result.runs).toFixed(1)}번 만남</small>;
  const total = TIES_START + Object.values(castle.people).reduce((sum, p) => sum + p.total, 0);
  return (
    <>
      <section>
        <h3>왕궁 대화</h3>
        <p className="note">일정 칸을 쓰지 않고 달마다 왕궁에서 사람을 만납니다. 같은 사람은 한 달에 한 번만 만납니다. 0이면 왕궁에 가지 않습니다.</p>
        <div className="rows">
          <NumberField
            label="한 달에 만나는 사람" unit="명" min={0} max={5} value={castle.visits} base={base.visits}
            onChange={(n) => update((d) => { d.castle.visits = Math.round(n); })}
          />
        </div>
      </section>
      <section>
        <h3>인맥을 주는 인물</h3>
        <p className="note">인맥은 {TIES_START}에서 시작하고 최대 {TIES_MAX.toLocaleString()}입니다. 지금 한도를 모두 채우면 {total.toLocaleString()}입니다.</p>
        {courtiers.map(({ name, from, perk }) => {
          const field = (key: 'manners' | 'per' | 'once' | 'total', label: string, min = 0) => (
            <NumberField
              label={label} min={min} value={castle.people[name][key]} base={base.people[name][key]}
              onChange={(n) => update((d) => { d.castle.people[name][key] = n; })}
            />
          );
          return (
            <div className="action-card" key={name}>
              <div className="action-head"><b>{name}</b>{visits(name)}</div>
              <div className="fields">
                {field('manners', '예의범절 ≥')}{field('per', `${from} ÷`, 1)}{field('once', '1회 최대')}{field('total', '누적 한도')}
              </div>
              {perk && <p className="note perk">{perk}{name === '장관' ? ' · 이벤트를 켜면 댄스대회 점수에 더함' : ' · 계산에는 넣지 않음'}</p>}
            </div>
          );
        })}
      </section>
      <section>
        <h3>특별한 인물</h3>
        <div className="action-card">
          <div className="action-head"><b>{jester.name}</b>{visits(jester.name)}</div>
          <div className="fields">
            {([['speech', '화술 ≥'], ['sense', '감수성 +'], ['social', '사교평가 −'], ['harpAt', `${HARP}까지 만남`]] as const).map(([key, label]) => (
              <NumberField
                key={key} label={label} min={0} value={castle.jester[key]} base={base.jester[key]}
                onChange={(n) => update((d) => { d.castle.jester[key] = n; })}
              />
            ))}
          </div>
          <p className="note perk">{HARP}가 있어야 광대 엔딩이 열립니다.</p>
        </div>
        <div className="action-card">
          <div className="action-head"><b>{prince.name}</b>{visits(prince.name)}</div>
          <div className="fields">
            <NumberField
              label="왕자와의 관계 +" min={0} value={castle.prince.bond} base={base.prince.bond}
              onChange={(n) => update((d) => { d.castle.prince.bond = n; })}
            />
          </div>
          <p className="note perk">매년 1월에만 만납니다. 정체는 왕자입니다.</p>
        </div>
      </section>
    </>
  );
}

export default function Settings({ config, update, result }: { config: Config; update: Update; result: Result | null }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('행동');
  const names = Object.keys(config.actions);
  const sections: [string, string[]][] = [
    ['근무', names.filter((n) => n.endsWith('근무') || n === '집안일')],
    ['교육', names.filter((n) => n.endsWith('교육'))],
    ['휴식', [REST]],
  ];
  const shareTotal = Object.values(config.players.shares).reduce((a, b) => a + b, 0);
  return (
    <>
      <div className="tabs">
        {tabs.map((t) => <button type="button" key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <div className="settings-body">
        {tab === '행동' && sections.map(([title, list]) => (
          <section key={title}>
            <h3>{title}</h3>
            {list.map((n) => <ActionCard key={n} name={n} config={config} update={update} result={result} />)}
          </section>
        ))}
        {tab === '왕궁' && <CastleSettings config={config} update={update} result={result} />}
        {tab === '이벤트' && worldGroups.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            <p className="note">{g.note}</p>
            <div className="rows">
              {g.fields.map(([key, label, unit, min, max]) => (
                <NumberField
                  key={key} label={label} unit={unit} min={min} max={max}
                  value={config.world[key]} base={defaultConfig.world[key]}
                  onChange={(n) => update((d) => { d.world[key] = n; })}
                />
              ))}
            </div>
          </section>
        ))}
        {tab === '생활' && lifeGroups.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            <p className="note">{g.note}</p>
            <div className="rows">
              {g.fields.map(([key, label, unit, min, max, step]) => (
                <NumberField
                  key={key} label={label} unit={unit} min={min} max={max} step={step}
                  value={config.life[key]} base={defaultConfig.life[key]}
                  onChange={(n) => update((d) => { d.life[key] = n; })}
                />
              ))}
            </div>
          </section>
        ))}
        {tab === '규칙' && ruleGroups.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            <p className="note">{g.note}</p>
            <div className="rows">
              {g.fields.map(([key, label, unit, min, max, step]) => (
                <NumberField
                  key={key} label={label} unit={unit} min={min} max={max} step={step}
                  value={config.rules[key]} base={defaultConfig.rules[key]}
                  onChange={(n) => update((d) => { d.rules[key] = key === 'actionsPerMonth' ? Math.round(n) : n; })}
                />
              ))}
            </div>
          </section>
        ))}
        {tab === '시작값' && (
          <section>
            <h3>별자리에 더하는 값</h3>
            <p className="note">10세 능력치는 생일의 별자리로 정해지고, 여기 적은 값을 더합니다. 생일과 혈액형(A·B·O·AB)은 플레이마다 고르게 나뉘고, 혈액형은 문서에 적힌 월별 효과를 그대로 적용합니다.</p>
            <div className="rows two">
              {allStats.map((s) => (
                <NumberField
                  key={s} label={s} value={config.startBonus[s]} base={defaultConfig.startBonus[s]}
                  onChange={(n) => update((d) => { d.startBonus[s] = n; })}
                />
              ))}
              <NumberField
                label="개인차(±)" min={0} value={config.startSpread} base={defaultConfig.startSpread}
                onChange={(n) => update((d) => { d.startSpread = n; })}
              />
            </div>
          </section>
        )}
        {tab === '플레이어' && (
          <>
            <section>
              <h3>유형 비중</h3>
              <p className="note">어떤 플레이어가 얼마나 많은지에 따라 엔딩 비율이 달라집니다. 모두 0이면 고르게 나눕니다.</p>
              <div className="rows">
                {playerTypes.map((t) => (
                  <div className="share" key={t.key}>
                    <NumberField
                      label={t.name} min={0} step={0.5} unit={shareTotal ? percent(config.players.shares[t.key] / shareTotal) : percent(1 / playerTypes.length)}
                      value={config.players.shares[t.key]} base={defaultConfig.players.shares[t.key]}
                      onChange={(n) => update((d) => { d.players.shares[t.key] = n; })}
                    />
                    <small>{t.hint}</small>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h3>고르는 습관</h3>
              <div className="rows">
                {habits.map(([key, label, min, step, hint]) => (
                  <div className="share" key={key}>
                    <NumberField
                      label={label} min={min} step={step} value={config.players[key]} base={defaultConfig.players[key]}
                      onChange={(n) => update((d) => { d.players[key] = n; })}
                    />
                    {hint && <small>{hint}</small>}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}
