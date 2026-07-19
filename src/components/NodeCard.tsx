'use client';

import { Handle, type Node, type NodeProps, Position } from '@xyflow/react';
import { motion } from 'framer-motion';
import type { CSSProperties } from 'react';
import type { GraphNode, NodeStatus, NodeType } from '@/types/graph';

export type DataNodeData = { node: GraphNode; status: NodeStatus };
export type DataNodeType = Node<DataNodeData, 'dataNode'>;

export const TYPE_COLORS: Record<NodeType, string> = {
  table: '#3B82F6',
  pipeline: '#8B5CF6',
  ml_model: '#F59E0B',
  dashboard: '#10B981',
};

const TYPE_ICONS: Record<NodeType, string> = {
  table: '🗃️',
  pipeline: '⚙️',
  ml_model: '🤖',
  dashboard: '📊',
};

function ringStyle(status: NodeStatus, typeColor: string): CSSProperties {
  switch (status) {
    case 'active':
      return {
        border: '2px solid #fff',
        boxShadow: `0 0 14px ${typeColor}`,
        backgroundColor: `color-mix(in srgb, ${typeColor} 10%, #1a1a1a)`,
      };
    case 'highlighted':
      return { border: `2px solid ${typeColor}` };
    case 'warning':
      return { border: '2px solid #F59E0B' };
    case 'error':
      return { border: '2px solid #EF4444' };
    default:
      return { border: '1px solid #333' };
  }
}

const STATUS_VARIANTS: Record<NodeStatus, { opacity: number; scale: number }> =
  {
    idle: { opacity: 1, scale: 1 },
    active: { opacity: 1, scale: 1.05 },
    highlighted: { opacity: 1, scale: 1 },
    warning: { opacity: 1, scale: 1 },
    error: { opacity: 1, scale: 1 },
    dimmed: { opacity: 0.15, scale: 1 },
  };

export function DataNode({ data }: NodeProps<DataNodeType>) {
  const { node, status } = data;
  const color = TYPE_COLORS[node.type];

  return (
    <motion.div
      layout
      animate={STATUS_VARIANTS[status]}
      transition={{ duration: 0.25 }}
      className="relative h-[64px] w-[200px] overflow-hidden rounded-md bg-[#1a1a1a]"
      style={ringStyle(status, color)}
    >
      <Handle type="target" position={Position.Left} className="!bg-[#333]" />
      <span
        className="absolute top-0 left-0 h-full w-1"
        style={{ backgroundColor: color }}
      />
      <div className="flex h-full flex-col justify-center gap-1 pr-2 pl-3">
        <div className="flex items-center gap-1.5 font-mono text-[12px] text-white">
          <span className="text-[14px]">{TYPE_ICONS[node.type]}</span>
          <span className="truncate">{node.label}</span>
        </div>
        <div className="text-[10px] text-[#666]">{node.owner}</div>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-[#333]" />
    </motion.div>
  );
}
