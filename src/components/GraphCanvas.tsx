'use client';

import {
  Background,
  BackgroundVariant,
  Controls,
  type Edge,
  type NodeMouseHandler,
  type NodeTypes,
  ReactFlow,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useMemo } from 'react';
import { DataNode, type DataNodeType } from '@/components/NodeCard';
import { computeLayout } from '@/lib/layout';
import type { GraphEdge, GraphNode, NodeStatus } from '@/types/graph';

interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  activeNodeIds: string[];
  isTraversing?: boolean;
  onNodeClick: (node: GraphNode) => void;
}

const nodeTypes: NodeTypes = { dataNode: DataNode };

function statusFor(nodeId: string, activeNodeIds: string[]): NodeStatus {
  if (activeNodeIds.length === 0) return 'idle';
  return activeNodeIds.includes(nodeId) ? 'active' : 'dimmed';
}

interface TraversalViewportProps {
  activeNodeIds: string[];
  isTraversing: boolean;
}

function TraversalViewport({
  activeNodeIds,
  isTraversing,
}: TraversalViewportProps) {
  const { fitView } = useReactFlow();

  useEffect(() => {
    if (!isTraversing || activeNodeIds.length === 0) return;
    void fitView({
      nodes: activeNodeIds.map((id) => ({ id })),
      padding: 0.3,
      duration: 400,
    });
  }, [activeNodeIds, isTraversing, fitView]);

  return null;
}

export function GraphCanvas({
  nodes,
  edges,
  activeNodeIds,
  isTraversing = false,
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

  const flowEdges = useMemo<Edge[]>(() => {
    const active = new Set(activeNodeIds);
    return edges.map((edge) => {
      const isFlowing =
        isTraversing && active.has(edge.source) && active.has(edge.target);
      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        animated: edge.animated ?? false,
        className: isFlowing ? 'edge-flowing' : undefined,
        style: {
          stroke: isFlowing
            ? '#ffffff50'
            : edge.highlighted
              ? '#ffffff60'
              : '#ffffff15',
          strokeWidth: isFlowing ? 2 : 1.5,
        },
      };
    });
  }, [edges, activeNodeIds, isTraversing]);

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
        fitViewOptions={{ padding: 0.15 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} color="#222" gap={20} />
        <Controls position="bottom-left" showInteractive={false} />
        <TraversalViewport
          activeNodeIds={activeNodeIds}
          isTraversing={isTraversing}
        />
      </ReactFlow>
    </div>
  );
}
