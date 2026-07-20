import { GRAPH_NODES } from '../lib/graphData';
import type { GraphNode, NodeType } from '../types/graph';

export type DataHubEntityType =
  | 'DATASET'
  | 'DATA_JOB'
  | 'ML_MODEL'
  | 'DASHBOARD';

export interface DataHubOwner {
  owner: string;
  type: string;
}

export interface DataHubSchemaField {
  fieldPath: string;
  nativeDataType: string;
}

export interface DataHubEntity {
  urn: string;
  type: DataHubEntityType;
  name: string;
  description: string;
  platform: string;
  ownership: { owners: DataHubOwner[] };
  tags: string[];
  lastModified: string;
  schemaFields?: DataHubSchemaField[];
}

export interface DataHubNode {
  urn: string;
  type: DataHubEntityType;
  name: string;
}

export interface DataHubEdge {
  source: string;
  target: string;
}

const ENTITY_TYPE_BY_NODE_TYPE: Record<NodeType, DataHubEntityType> = {
  table: 'DATASET',
  pipeline: 'DATA_JOB',
  ml_model: 'ML_MODEL',
  dashboard: 'DASHBOARD',
};

const NODE_TYPE_BY_ENTITY_TYPE: Record<DataHubEntityType, NodeType> = {
  DATASET: 'table',
  DATA_JOB: 'pipeline',
  ML_MODEL: 'ml_model',
  DASHBOARD: 'dashboard',
};

const PLATFORM_BY_NODE_TYPE: Record<NodeType, string> = {
  table: 'postgres',
  pipeline: 'airflow',
  ml_model: 'mlflow',
  dashboard: 'looker',
};

const OWNER_URN_PREFIX = 'urn:li:corpGroup:';

export function nodeUrn(node: Pick<GraphNode, 'id' | 'type'>): string {
  switch (node.type) {
    case 'table':
      return `urn:li:dataset:(urn:li:dataPlatform:postgres,${node.id},PROD)`;
    case 'pipeline':
      return `urn:li:dataJob:(urn:li:dataFlow:(airflow,pipelines,PROD),${node.id})`;
    case 'ml_model':
      return `urn:li:mlModel:(urn:li:dataPlatform:mlflow,${node.id},PROD)`;
    case 'dashboard':
      return `urn:li:dashboard:(looker,${node.id})`;
  }
}

export const URN_BY_ID: ReadonlyMap<string, string> = new Map(
  GRAPH_NODES.map((node) => [node.id, nodeUrn(node)])
);

export const ID_BY_URN: ReadonlyMap<string, string> = new Map(
  GRAPH_NODES.map((node) => [nodeUrn(node), node.id])
);

export function toDataHubEntity(node: GraphNode): DataHubEntity {
  return {
    urn: nodeUrn(node),
    type: ENTITY_TYPE_BY_NODE_TYPE[node.type],
    name: node.label,
    description: node.description,
    platform: PLATFORM_BY_NODE_TYPE[node.type],
    ownership: {
      owners: [
        { owner: `${OWNER_URN_PREFIX}${node.owner}`, type: 'TECHNICAL_OWNER' },
      ],
    },
    tags: node.tags,
    lastModified: node.last_updated,
    schemaFields: node.schema?.map((column) => ({
      fieldPath: column.column,
      nativeDataType: column.type,
    })),
  };
}

export function toDataHubNode(node: GraphNode): DataHubNode {
  return {
    urn: nodeUrn(node),
    type: ENTITY_TYPE_BY_NODE_TYPE[node.type],
    name: node.label,
  };
}

export function toGraphNode(entity: DataHubEntity): GraphNode | null {
  const id = ID_BY_URN.get(entity.urn);
  if (!id) return null;
  const owner =
    entity.ownership.owners[0]?.owner.replace(OWNER_URN_PREFIX, '') ??
    'unknown';
  return {
    id,
    type: NODE_TYPE_BY_ENTITY_TYPE[entity.type],
    label: entity.name,
    owner,
    last_updated: entity.lastModified,
    description: entity.description,
    tags: entity.tags,
    schema: entity.schemaFields?.map((field) => ({
      column: field.fieldPath,
      type: field.nativeDataType,
    })),
    status: 'idle',
    position: { x: 0, y: 0 },
  };
}
