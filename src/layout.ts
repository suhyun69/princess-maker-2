import type { Edge, Node } from '@xyflow/react';
import { actions } from './actions';
import { courtiers, HARP, jester, prince, PRINCESS_BOND, TIES_MAX, TIES_START } from './castle';
import { endingGroups } from './endings';
import { conditionGroups, directRules, endingRules, gates, ruleNeeds, rulesOfGroup } from './rules';
import { reputations, reputationSkills, stats, statsOfRule } from './stats';

export type EndingNodeType = Node<{ name: string }, 'ending'>;
export type RuleNodeType = Node<{ name: string }, 'rule'>;
export type StatNodeType = Node<{ name: string }, 'stat' | 'reputation'>;
export type ActionNodeType = Node<{ name: string }, 'action'>;
/** 여러 규칙을 합친 노드. 입력은 하나, 출력 단자는 규칙마다 하나씩이다. */
export type SwitchNodeType = Node<{ title: string; outputs: { id: string; label: string }[] }, 'switch'>;
/** 한 줄(열) 전체를 감싸는 제목 상자 */
export type ColumnNodeType = Node<{ title: string; count: number; color: string }, 'column'>;
export type AppNode = SwitchNodeType | ColumnNodeType | ActionNodeType | EndingNodeType | RuleNodeType | StatNodeType;

const ACTION_W = 170;
const STAT_W = 120;
const GATE_W = 330;
const COURT_W = 230;
const CONDITION_W = 520;
const ENDING_W = 190;
const COLUMN_GAP = 190;
const STAT_X = ACTION_W + COLUMN_GAP;
const REPUTATION_X = STAT_X + STAT_W + COLUMN_GAP;
const KARMA_X = REPUTATION_X + ACTION_W + COLUMN_GAP;
const ART_X = KARMA_X + GATE_W + COLUMN_GAP;
const EVALUATION_X = ART_X + GATE_W + COLUMN_GAP;
const CONDITION_X = EVALUATION_X + GATE_W + COLUMN_GAP;
const ENDING_X = CONDITION_X + CONDITION_W + COLUMN_GAP;
const NODE_H = 32;
const GAP = 12;
/** styles.css의 .switch-title, .switch-output 높이와 같아야 한다. */
const SWITCH_TITLE_H = 36;
const SWITCH_OUTPUT_H = 28;
const SWITCH_PAD = 8;
const PAD = 20;
const HEADER = 64;
/** 같은 세로줄에 쌓인 상자 사이 간격 */
const STACK_GAP = 50;

const endings = endingGroups.flatMap((g) => g.endings.map((e) => ({ ...e, color: g.color })));

for (const e of endings) if (!endingRules[e.id]) throw new Error(`판정 규칙이 없는 엔딩: ${e.id} ${e.name}`);
const rules = [...ruleNeeds.keys()];

const actionId = (name: string) => `action:${name}`;
const statId = (stat: string) => `stat:${stat}`;
const ruleId = (rule: string) => `rule:${rule}`;

const columnId = (type: string) => `column:${type}`;

/** 좌표는 줄을 감싸는 상자(부모) 기준이라 상자를 끌면 안의 노드도 함께 움직인다. */
const column = <T extends string>(
  type: T, items: { id: string; name: string }[], width: number, parent: string = type,
) =>
  items.map(({ id, name }, i) => ({
    id,
    type,
    parentId: columnId(parent),
    position: { x: PAD, y: HEADER + i * (NODE_H + GAP) },
    width,
    height: NODE_H,
    data: { name },
  }));

const frameHeight = (count: number) => HEADER + count * (NODE_H + GAP) - GAP + PAD;
/** 앞 상자 바로 아래에 쌓을 때의 y 좌표 */
const below = (count: number) => frameHeight(count) + STACK_GAP;

/** 갈림길은 노드 하나로 합치고, 결과마다 출력 단자를 둔다. */
const switches = gates.map((g) => ({ ...g, id: `switch:gate:${g.key}`, rules: g.outputs.map((o) => o.rule) }));
const switchOfRule = new Map(switches.flatMap((s) => s.rules.map((r) => [ruleId(r), s.id] as const)));

/** 규칙 등의 논리 id → 화면에서 그것을 담고 있는 노드 id */
export const nodeIdOf = (id: string) => switchOfRule.get(id) ?? id;
/** 노드 id → 그 노드가 담고 있는 논리 id들 */
export const logicalIdsOf = (nodeId: string) =>
  switches.find((s) => s.id === nodeId)?.rules.map(ruleId) ?? [nodeId];

const frame = (
  type: string, title: string, color: string, count: number, x: number, width: number, y = 0,
): ColumnNodeType => ({
  id: columnId(type),
  type: 'column',
  position: { x: x - PAD, y },
  width: width + PAD * 2,
  height: frameHeight(count),
  dragHandle: '.column-title',
  selectable: false,
  data: { title, count, color },
});

/** 일정 칸을 쓰지 않는 행동이라 actions.ts에는 없다. */
const CASTLE_TALK = '왕궁 대화';
export const actionNodes: ActionNodeType[] = column(
  'action', [...actions.map((a) => a.name), CASTLE_TALK].map((name) => ({ id: actionId(name), name })), ACTION_W,
);
export const statNodes: StatNodeType[] = column(
  'stat', stats.map((s) => ({ id: statId(s), name: s })), STAT_W,
);
export const reputationNodes: StatNodeType[] = column(
  'reputation', reputations.map((r) => ({ id: statId(r), name: r })), ACTION_W,
);

/** 왕궁 대화 → 인물(면회 조건) → 인물별 인맥 → 얻는 것 */
const TIES = `총 인맥 (${TIES_START}에서 시작, 최대 ${TIES_MAX.toLocaleString()})`;
const BOND = `왕자와의 관계 (프린세스는 ${PRINCESS_BOND} 이상)`;
const court = [
  ...courtiers.map((c) => ({ name: c.name, label: `${c.name} · 예의범절 ≥ ${c.manners}`, needs: ['예의범절'] })),
  { name: jester.name, label: `${jester.name} · 화술 ≥ ${jester.speech}`, needs: ['화술'] },
  { name: prince.name, label: `${prince.name} · 매년 ${prince.month}월 31일`, needs: [] },
];
/** from: 인맥이 오르는 양을 정하는 능력치. 어릿광대와 청년무관은 총 인맥을 올리지 않고 다른 것을 준다. */
type Tie = { name: string; label: string; from?: string; gives: string[]; up?: string[]; down?: string[] };
const ties: Tie[] = [
  ...courtiers.map((c) => ({
    name: c.name, from: c.from, gives: [TIES, ...(c.perk ? [c.perk] : [])],
    label: `${c.name} 인맥 · ${c.from} ÷ ${c.per} (1회 ${c.once}, 누적 ${c.total})`,
  })),
  {
    name: jester.name, gives: [HARP], up: ['감수성'], down: ['사교평가'],
    label: `${jester.name} · 인맥 없음 (감수성 +${jester.sense}, 사교평가 −${jester.social})`,
  },
  { name: prince.name, gives: [BOND], label: `${prince.name} · 인맥 없음 (왕자와의 관계 +${prince.bond})` },
];
const courtId = (name: string) => `court:${name}`;
const tieId = (name: string) => `tie:${name}`;
const gainId = (name: string) => `gain:${name}`;
const gains = [...new Set(ties.flatMap((t) => t.gives))];
const gainLabel: Record<string, string> = { [HARP]: `${HARP} (${jester.harpAt}번 만나면)` };
export const courtNodes: RuleNodeType[] = [
  ...column('rule', court.map((c) => ({ id: courtId(c.name), name: c.label })), COURT_W, 'court'),
  ...column('rule', ties.map((t) => ({ id: tieId(t.name), name: t.label })), GATE_W, 'tie'),
  ...column('rule', gains.map((g) => ({ id: gainId(g), name: gainLabel[g] ?? g })), GATE_W, 'gain'),
];

const colorOf = (key: string) => endingGroups.find((g) => g.key === key)!.color;

const gateNode = (sw: (typeof switches)[number]): SwitchNodeType => ({
  id: sw.id,
  type: 'switch',
  parentId: columnId(sw.id),
  position: { x: PAD, y: HEADER },
  width: GATE_W,
  height: SWITCH_TITLE_H + sw.outputs.length * SWITCH_OUTPUT_H + SWITCH_PAD,
  data: { title: sw.title, outputs: sw.outputs.map((o) => ({ id: ruleId(o.rule), label: o.label })) },
});
const gateNodes = switches.map(gateNode);
const gateHeight = (key: string) => HEADER + gateNodes.find((n) => n.id === `switch:gate:${key}`)!.height! + PAD;

const conditionColumn = (key: string) => `condition-${key}`;
const conditionNodes: RuleNodeType[] = conditionGroups.flatMap((g) =>
  column('rule', rulesOfGroup(g.key).map((r) => ({ id: ruleId(r), name: r })), CONDITION_W, conditionColumn(g.key)),
);
export const ruleNodes = [...gateNodes, ...conditionNodes];

const endingColumns = endingGroups.map((g) => ({
  ...g,
  parent: `ending-${g.key}`,
  nodes: column('ending', g.endings, ENDING_W, `ending-${g.key}`),
}));
export const endingNodes: EndingNodeType[] = endingColumns.flatMap((c) => c.nodes);

/** 조건 상자는 엔딩 상자와 나란히 놓아 조건과 엔딩이 같은 높이로 이어지게 한다. */
let endingY = 0;
const endingFrames: ColumnNodeType[] = [];
const conditionFrames: ColumnNodeType[] = [];
for (const { key, parent, rank, label, color, nodes } of endingColumns) {
  endingFrames.push(frame(parent, `${rank} · ${label}`, color, nodes.length, ENDING_X, ENDING_W, endingY));
  let y = endingY;
  for (const g of conditionGroups.filter((c) => c.endingKey === key)) {
    const count = rulesOfGroup(g.key).length;
    conditionFrames.push(frame(conditionColumn(g.key), g.title, color, count, CONDITION_X, CONDITION_W, y));
    y += below(count);
  }
  endingY = Math.max(endingY + below(nodes.length), y);
}

/** 갈림길에서 나가는 선이 다음 갈림길을 지나지 않도록 업보·예술은 위로, 평가는 3순위 엔딩이 시작되는 높이로 어긋나게 둔다. */
const gateY: Record<string, number> = {
  karma: -gateHeight('karma') - STACK_GAP,
  art: -gateHeight('karma') - gateHeight('art') - STACK_GAP * 2,
  reputation: conditionFrames.find((f) => f.id === columnId(conditionColumn('multi')))!.position.y,
};
const gateX: Record<string, number> = { karma: KARMA_X, art: ART_X, reputation: EVALUATION_X };
const gateFrames = gates.map((g): ColumnNodeType => ({
  ...frame(
    `switch:gate:${g.key}`, g.boxTitle, g.key === 'reputation' ? '#5b7fb0' : colorOf(g.key), 1, gateX[g.key], GATE_W,
    gateY[g.key],
  ),
  height: gateHeight(g.key),
}));

export const columnNodes: ColumnNodeType[] = [
  frame('action', '행동', '#8a6fc0', actionNodes.length, 0, ACTION_W),
  frame('stat', '능력치·기술', '#5a9a72', statNodes.length, STAT_X, STAT_W),
  frame('reputation', '평가', '#b5a03a', reputationNodes.length, REPUTATION_X, ACTION_W),
  // 갈림길은 위쪽에 있어, 평가 아래의 빈 곳에 왕궁 상자를 둔다.
  frame('court', '왕궁 인물', '#b0793a', court.length, REPUTATION_X, COURT_W, below(reputationNodes.length)),
  frame('tie', '인맥', '#b0793a', ties.length, KARMA_X, GATE_W, below(reputationNodes.length)),
  frame('gain', '왕궁에서 얻는 것', '#b0793a', gains.length, ART_X, GATE_W, below(reputationNodes.length)),
  ...gateFrames,
  ...conditionFrames,
  ...endingFrames,
];

const knownTargets = new Set([...statNodes.map((n) => n.id), ...reputationNodes.map((n) => n.id), ...rules.map(ruleId)]);
const checked = (id: string, owner: string) => {
  if (!knownTargets.has(id)) throw new Error(`${owner}의 연결 대상이 없음: ${id}`);
  return id;
};
const actionEdges: Edge[] = actions.flatMap((a) => {
  const source = actionId(a.name);
  const connect = (ids: string[], className: string): Edge[] =>
    ids.map((id) => ({ id: `${source}->${id}`, source, target: checked(id, a.name), className }));
  return [
    ...connect((a.up ?? []).map(statId), 'up-edge'),
    ...connect((a.down ?? []).map(statId), 'down-edge'),
    ...connect((a.rules ?? []).map(ruleId), 'direct-edge'),
  ];
});
const reputationEdges: Edge[] = reputations.flatMap((reputation) =>
  reputationSkills[reputation].map((skill) => ({
    id: `${statId(skill)}->${statId(reputation)}`,
    source: statId(skill),
    target: statId(reputation),
    className: 'up-edge',
  })),
);
const courtEdge = (source: string, target: string, className: string): Edge => ({ id: `${source}->${target}`, source, target, className });
const courtEdges: Edge[] = [
  ...court.flatMap((c) => [
    courtEdge(actionId(CASTLE_TALK), courtId(c.name), 'grade-edge'),
    ...c.needs.map((s) => courtEdge(checked(statId(s), c.name), courtId(c.name), 'stat-edge')),
  ]),
  ...ties.flatMap((t) => {
    const id = tieId(t.name);
    return [
      courtEdge(courtId(t.name), id, 'up-edge'),
      ...(t.from ? [courtEdge(checked(statId(t.from), t.name), id, 'stat-edge')] : []),
      ...t.gives.map((g) => courtEdge(id, gainId(g), 'up-edge')),
      ...(t.up ?? []).map((s) => courtEdge(id, checked(statId(s), t.name), 'up-edge')),
      ...(t.down ?? []).map((s) => courtEdge(id, checked(statId(s), t.name), 'down-edge')),
    ];
  }),
];
const harpEdge: Edge = {
  id: `${gainId(HARP)}->${ruleId(directRules.harp)}`, source: gainId(HARP), target: ruleId(directRules.harp), className: 'direct-edge',
};
const statEdges: Edge[] = rules.flatMap((rule) =>
  statsOfRule(rule).map((stat) => ({
    id: `${statId(stat)}->${ruleId(rule)}`,
    source: statId(stat),
    target: ruleId(rule),
    className: 'stat-edge',
  })),
);
const ruleNeedEdges: Edge[] = [...ruleNeeds].flatMap(([rule, needs]) =>
  needs.map((need) => ({
    id: `${ruleId(need)}->${ruleId(rule)}`,
    source: ruleId(need),
    target: ruleId(rule),
    className: 'grade-edge',
  })),
);
const ruleEdges: Edge[] = endings.flatMap((e) =>
  endingRules[e.id].map((rule) => ({
    id: `${ruleId(rule)}->${e.id}`,
    source: ruleId(rule),
    target: e.id,
    style: { stroke: e.color },
  })),
);

/** links: 이 선이 나타내는 원래 연결들. 합친 노드의 입력선은 여러 연결을 겸한다. */
export type AppEdge = Edge<{ links: { from: string; to: string }[] }>;

/** 합친 노드에 닿는 선은 그 노드로 돌리고, 양 끝과 종류가 같아진 선은 하나로 합친다. */
const mergedEdges = new Map<string, AppEdge>();
for (const e of [...actionEdges, ...reputationEdges, ...courtEdges, harpEdge, ...statEdges, ...ruleNeedEdges, ...ruleEdges]) {
  const source = nodeIdOf(e.source);
  const target = nodeIdOf(e.target);
  const sourceHandle = switchOfRule.has(e.source) ? e.source : e.sourceHandle;
  const link = { from: e.source, to: e.target };
  const key = [source, sourceHandle, target, e.targetHandle, e.className].join('|');
  const merged = mergedEdges.get(key);
  if (merged) merged.data!.links.push(link);
  else {
    mergedEdges.set(key, {
      ...e, source, sourceHandle, target,
      data: { links: [link] },
    });
  }
}
export const initialEdges: AppEdge[] = [...mergedEdges.values()];
