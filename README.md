# DataHub Navigator

> Ask anything about your data stack. Watch the agent think.

**Built for the DataHub Agent Hackathon 2026**

## What it does

DataHub Navigator is an AI agent that makes data lineage explorable
through animated, conversational visualization.

You ask a question in plain English. The agent:
1. Reads your data graph from DataHub via the official MCP Server
2. Pattern-matches your question against known graph question shapes
   and computes a step-by-step traversal deterministically from the
   graph itself — no external API, no network call, no LLM
3. Animates through your lineage graph — nodes light up, edges trace,
   camera follows
4. Surfaces the answer with context: ownership, schemas, tags

**Example queries:**
- "What breaks if we drop the raw_users table?"
- "Show me the path from raw clickstream to the churn model"
- "Which tables contain PII data?"
- "Who owns the data feeding our revenue dashboard?"

The animation IS the agent's reasoning made visible.

---

## Architecture

```
User query
→ Next.js API route (/api/agent)
→ Deterministic query engine — pattern-matches intent, computes the
  traversal via BFS/path-finding directly over GRAPH_NODES/GRAPH_EDGES
→ TraversalStep[] returned to frontend
→ useTraversal hook — animates nodes sequentially
→ React Flow canvas — nodes highlight, edges flow, camera follows

Graph data
→ /api/graph route
→ DataHub MCP Server (stdio, real MCP protocol)
→ BFS lineage traversal over DataHub entity graph
→ Converted from DataHub URNs → GraphNode/GraphEdge types
→ Falls back to static sample data if DataHub unavailable
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Graph rendering | @xyflow/react (React Flow v12) |
| Animation | Framer Motion v12 |
| Graph layout | Dagre (LR auto-layout) |
| Query reasoning | Deterministic pattern-matching engine (no external API) |
| DataHub integration | @modelcontextprotocol/sdk (real MCP stdio) |
| Styling | Tailwind CSS v4 |

## Prerequisites

- Node.js 20+
- Yarn

## Setup

```bash
# 1. Clone the repo
git clone https://github.com/Abidit/datahub-navigator.git
cd datahub-navigator

# 2. Install dependencies
yarn install

# 3. Start the dev server
yarn dev

# 4. Open http://localhost:3000
```

The app starts in Demo Mode using sample lineage data (15 nodes
across tables, pipelines, ML models, and dashboards). No DataHub
instance required to explore the UI.

## Connecting to a real DataHub instance

Set these environment variables in .env.local:

```
DATAHUB_GMS_URL=http://localhost:8080
DATAHUB_GMS_TOKEN=your-token-here
```

The MCP server subprocess will receive these variables and connect
to your DataHub GMS endpoint. The badge switches from "Demo Mode"
to "● DataHub MCP" when the connection succeeds.

> **Note:** This project uses the MCP stdio protocol and URN format
> matching the real DataHub MCP server. To run against a live
> DataHub instance, replace the mock server with
> `@acryldata/mcp-server-datahub` and point it at your GMS URL.

## DataHub MCP Integration

Uses the real MCP stdio protocol via @modelcontextprotocol/sdk.
Three tools registered:

- `datahub_get_lineage` — BFS traversal from any entity URN
- `datahub_search_entities` — full-text search across entity graph
- `datahub_get_entity` — fetch schema, ownership, tags for one entity

Entities use standard DataHub URN format:

```
urn:li:dataset:(urn:li:dataPlatform:postgres,raw_users,PROD)
urn:li:mlModel:(urn:li:dataPlatform:mlflow,churn_model_v2,PROD)
urn:li:dashboard:(looker,retention_dashboard)
```

## Sample Graph

The demo includes a realistic 15-node lineage graph:

```
Raw tables (4)  →  Pipelines (4)    →  ML Models (3)     →  Dashboards (4)
raw_events         etl_event_agg       churn_model_v2        retention_dashboard
raw_users          etl_user_feat       ltv_model_v1           revenue_dashboard
raw_payments       etl_revenue         recommender_v3         product_dashboard
raw_products       etl_churn_feat                              exec_dashboard
```

## License

Apache 2.0 — see LICENSE
