import { useCallback, useMemo, useState } from 'react';
import { Background, BackgroundVariant, Controls, Panel, ReactFlow, type NodeChangeset } from '@xyflow/react';
import {
  actionNodes, columnNodes, courtNodes, endingNodes, initialEdges, logicalIdsOf, nodeIdOf, reputationNodes, ruleNodes, statNodes,
  type AppNode,
} from './layout';
import { nodeTypes } from './nodes';

// 부모인 상자가 안의 노드보다 배열에서 앞에 있어야 한다.
const initialNodes: AppNode[] = [...columnNodes, ...actionNodes, ...statNodes, ...reputationNodes, ...courtNodes, ...ruleNodes, ...endingNodes];
// 전체를 맞추면 글자를 읽을 수 없으므로 맨 위부터 읽을 수 있는 크기로 시작한다.
// 양 끝 줄(행동, 엔딩)의 윗부분만 맞추면 사이의 줄도 모두 들어온다.
const initialFit = {
  nodes: [actionNodes, endingNodes].flatMap((c) => c.slice(0, 16).map(({ id }) => ({ id }))),
  maxZoom: 1.2,
};

/** 시작 노드에서 한 방향으로만 선을 따라가며 닿는 노드와 선을 모은다. */
function trace(start: Set<string>, direction: 'up' | 'down') {
  const [from, to] = direction === 'up' ? (['to', 'from'] as const) : (['from', 'to'] as const);
  // 합친 노드는 출력마다 다른 규칙이므로, 화면의 노드가 아니라 논리 id(from/to)를 따라간다.
  const queue = new Set(start);
  const nodeIds = new Set(start);
  const edgeIds = new Set<string>();
  // Set은 순회 중 추가된 항목도 이어서 돈다.
  for (const id of queue) {
    for (const e of initialEdges) {
      for (const link of e.data!.links) {
        if (link[from] !== id) continue;
        edgeIds.add(e.id);
        nodeIds.add(link[to]);
        queue.add(link[to]);
      }
    }
  }
  return { nodeIds, edgeIds };
}

export default function App() {
  const [nodes, setNodes] = useState(initialNodes);
  const onNodesChange = useCallback(
    (changes: NodeChangeset<AppNode>) => setNodes((ns) => changes.applyTo(ns)),
    [],
  );

  // 노드를 선택하면 행동 → 능력치 → 평가·왕궁 대화 → 판정 → 조건 → 엔딩으로 이어지는 경로만 남기고 나머지는 흐리게 한다.
  const selectedKey = nodes.filter((n) => n.selected).map((n) => n.id).join('\n');
  const { edges, lit } = useMemo(() => {
    if (!selectedKey) return { edges: initialEdges, lit: null };
    const selected = new Set(selectedKey.split('\n').flatMap(logicalIdsOf));
    const up = trace(selected, 'up');
    const down = trace(selected, 'down');
    const lit = new Set([...up.nodeIds, ...down.nodeIds].map(nodeIdOf));
    const edges = initialEdges.map((e) => ({
      ...e,
      className: `${e.className ?? ''} ${up.edgeIds.has(e.id) || down.edgeIds.has(e.id) ? 'lit' : 'dim'}`,
    }));
    return { edges, lit };
  }, [selectedKey]);

  const shownNodes = useMemo(
    () => (lit ? nodes.map((n) => (n.type === 'column' || lit.has(n.id) ? n : { ...n, className: 'dim' })) : nodes),
    [nodes, lit],
  );

  return (
    <ReactFlow<AppNode>
      nodes={shownNodes}
      edges={edges}
      onNodesChange={onNodesChange}
      nodeTypes={nodeTypes}
      forceColorMode="dark"
      fitView
      fitViewOptions={initialFit}
      minZoom={0.1}
      maxZoom={2.5}
      panOnScroll
      nodesConnectable={false}
      edgesFocusable={false}
      deleteKeyCode={null}
    >
      <Background variant={BackgroundVariant.Lines} gap={100} color="#2a2a2a" bgColor="#1e1e1e" />
      <Panel position="top-center" className="legend">
        <span className="up">증가</span>
        <span className="down">감소</span>
        <span className="direct">이력·관계·아이템으로 직접 충족</span>
      </Panel>
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
