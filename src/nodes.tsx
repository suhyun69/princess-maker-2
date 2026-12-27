import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { ActionNodeType, ColumnNodeType, EndingNodeType, RuleNodeType, StatNodeType, SwitchNodeType } from './layout';

export const EndingNode = memo(({ data }: NodeProps<EndingNodeType>) => (
  <div className="flow-node">
    <Handle type="target" position={Position.Left} />
    {data.name}
  </div>
));

export const RuleNode = memo(({ data }: NodeProps<RuleNodeType>) => (
  <div className="flow-node rule-node">
    <Handle type="target" position={Position.Left} />
    {data.name}
    <Handle type="source" position={Position.Right} />
  </div>
));

export const StatNode = memo(({ data }: NodeProps<StatNodeType>) => (
  <div className="flow-node stat-node">
    <Handle type="target" position={Position.Left} />
    {data.name}
    <Handle type="source" position={Position.Right} />
  </div>
));

export const ReputationNode = memo(({ data }: NodeProps<StatNodeType>) => (
  <div className="flow-node reputation-node">
    <Handle type="target" position={Position.Left} />
    {data.name}
    <Handle type="source" position={Position.Right} />
  </div>
));

export const ActionNode = memo(({ data }: NodeProps<ActionNodeType>) => (
  <div className="flow-node action-node">
    {data.name}
    <Handle type="source" position={Position.Right} />
  </div>
));

export const SwitchNode = memo(({ data }: NodeProps<SwitchNodeType>) => (
  <div className="switch-node">
    <div className="switch-title">
      <Handle type="target" position={Position.Left} />
      {data.title}
    </div>
    {data.outputs.map((o) => (
      <div className="switch-output" key={o.id}>
        {o.label}
        <Handle id={o.id} type="source" position={Position.Right} />
      </div>
    ))}
  </div>
));

export const ColumnNode = memo(({ data }: NodeProps<ColumnNodeType>) => (
  <div className="column-node" style={{ background: `${data.color}1f`, borderColor: `${data.color}99` }}>
    <div className="column-title" style={{ background: `${data.color}59` }}>
      {data.title} <small>{data.count}</small>
    </div>
  </div>
));

export const nodeTypes = {
  column: ColumnNode, switch: SwitchNode,
  action: ActionNode, stat: StatNode, reputation: ReputationNode, rule: RuleNode, ending: EndingNode,
};
