'use client';

import {
  Background,
  BackgroundVariant,
  Controls,
  type Edge,
  type NodeMouseHandler,
  type NodeTypes,
  ReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback, useMemo } from 'react';
import { DataNode, type DataNodeType } from '@/components/NodeCard';
import { computeLayout } from '@/lib/layout';
import type { GraphEdge, GraphNode, NodeStatus } from '@/types/graph';

interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  activeNodeIds: string[];
  onNodeClick: (node: GraphNode) => void;
}

const nodeTypes: NodeTypes = { dataNode: DataNode };

function statusFor(nodeId: string, activeNodeIds: string[]): NodeStatus {
  if (activeNodeIds.length === 0) return 'idle';
  return activeNodeIds.includes(nodeId) ? 'active' : 'dimmed';
}

export function GraphCanvas({
  nodes,
  edges,
  activeNodeIds,
  onNodeClick,
}: GraphCanvasProps) {
  const layoutedNodes = useMemo(
    () => computeLayout(nodes, edges),
    [nodes, edges]
  );

  const flowNodes = useMemo<DataNodeType[]>(
    () =>
      layoutedNodes.map((node) => ({
        id: node.id,
        type: 'dataNode',
        position: node.position,
        data: { node, status: statusFor(node.id, activeNodeIds) },
      })),
    [layoutedNodes, activeNodeIds]
  );

  const flowEdges = useMemo<Edge[]>(
    () =>
      edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        animated: edge.animated ?? false,
        style: { stroke: edge.highlighted ? '#fff' : '#333', strokeWidth: 1.5 },
      })),
    [edges]
  );

  const handleNodeClick = useCallback<NodeMouseHandler<DataNodeType>>(
    (_, flowNode) => {
      onNodeClick(flowNode.data.node);
    },
    [onNodeClick]
  );

  return (
    <div className="h-full w-full bg-[#0A0A0A]">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onNodeClick={handleNodeClick}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} color="#222" gap={20} />
        <Controls position="bottom-left" showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
