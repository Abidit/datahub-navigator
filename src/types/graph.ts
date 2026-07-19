export type NodeType = 'table' | 'pipeline' | 'ml_model' | 'dashboard';

export type NodeStatus =
  | 'idle'
  | 'active'
  | 'highlighted'
  | 'warning'
  | 'error'
  | 'dimmed';

export interface SchemaColumn {
  column: string;
  type: string;
}

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  owner: string;
  last_updated: string;
  description: string;
  tags: string[];
  schema?: SchemaColumn[];
  status: NodeStatus;
  position: { x: number; y: number };
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  animated?: boolean;
  highlighted?: boolean;
}

export interface TraversalStep {
  nodeId: string;
  narrative: string;
  delay: number;
}

export type HighlightType = 'info' | 'warning' | 'error';

export interface OllamaResponse {
  traversal: string[];
  narrative: string[];
  answer: string;
  highlight_type: HighlightType;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  content: string;
  timestamp: number;
  traversal?: TraversalStep[];
}
