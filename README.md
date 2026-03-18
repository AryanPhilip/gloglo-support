# GloGlo Support Agent

Production-grade customer support agent for [GloGlo](https://gloglo.co) glucose gummies. Built with TypeScript, Next.js, Effect-ts, Postgres, and the Vercel AI SDK.

This isn't a chatbot wrapper. It's a complete support system with hybrid RAG retrieval, tool-calling orchestration, multi-signal escalation, and a human agent dashboard.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Next.js App Router                          │
│                                                                     │
│  ┌──────────┐  ┌────────────┐  ┌──────────────┐  ┌─────────────┐  │
│  │ Landing   │  │ Chat UI    │  │ Dashboard    │  │ Design Doc  │  │
│  │ /         │  │ /chat/[id] │  │ /dashboard   │  │ /design     │  │
│  └──────────┘  └─────┬──────┘  └──────┬───────┘  └─────────────┘  │
│                       │                │                            │
│  ─────────────────────┼────────────────┼──────────── API ────────  │
│                       │                │                            │
│  ┌────────────────────▼────────────────▼───────────────────────┐   │
│  │                    Effect-ts Service Layer                   │   │
│  │                                                              │   │
│  │  ┌─────────────┐  ┌────────────────┐  ┌──────────────────┐ │   │
│  │  │ ChatService  │  │ KnowledgeService│  │ EscalationService│ │   │
│  │  │ streamText() │  │ hybrid retrieve │  │ 4-signal eval    │ │   │
│  │  └──────┬──────┘  └───────┬────────┘  └────────┬─────────┘ │   │
│  │         │                 │                     │            │   │
│  │  ┌──────┴──────┐  ┌──────┴───────┐  ┌─────────┴────────┐  │   │
│  │  │ OrderService │  │EmbeddingServ.│  │ TicketService    │  │   │
│  │  │ lookupOrder()│  │ Ollama embed │  │ MessageService   │  │   │
│  │  └─────────────┘  │ mxbai-embed  │  │ CRUD + persist   │  │   │
│  │                    └──────────────┘  └──────────────────┘  │   │
│  │                                                              │   │
│  │  Composed via Layer.mergeAll → ManagedRuntime (warm start)   │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                     │
└────────────────────────────┬────────────────────────────────────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
     ┌────────────┐  ┌────────────┐  ┌──────────┐
     │  Postgres   │  │   Ollama   │  │  Ollama  │
     │  pgvector   │  │  qwen3:4b  │  │ mxbai-   │
     │  pg_trgm    │  │  (chat)    │  │ embed-   │
     │             │  │            │  │ large    │
     │ tickets     │  │ /v1/chat/  │  │ (1024d)  │
     │ messages    │  │ completions│  │          │
     │ orders      │  └────────────┘  └──────────┘
     │ knowledge   │
     │ _chunks     │
     │  (HNSW idx) │
     └─────────────┘
```

## System Design

### Retrieval Pipeline (Hybrid RAG)

The knowledge service doesn't just do vector search. It fuses two retrieval strategies and reranks:

```
Query → Embed (mxbai-embed-large, 1024d)
         │
         ├─→ Dense: pgvector cosine similarity (HNSW) → top 12
         │
         ├─→ Lexical: ts_rank_cd + pg_trgm trigram    → top 12
         │
         └─→ Reciprocal Rank Fusion (k=60)
              │
              └─→ Optional cross-encoder rerank → top 3 chunks
```

Why hybrid? Dense retrieval misses exact keyword matches ("gluten free"), and lexical search misses semantic similarity ("allergy-safe"). Fusing both with RRF gives the best of each. The trigram index catches partial matches and typos that full-text search alone would miss.

### Escalation Logic (4-Signal, Priority-Ordered)

```
1. Medical safety keywords  →  immediate escalate (no exceptions)
2. Confidence < 0.6         →  escalate (low_confidence)
3. Intent === UNKNOWN        →  escalate (out_of_scope)
4. Turn count > 8           →  escalate (max_turns_exceeded)
```

Signal 1 is the differentiator. GloGlo is consumed by people with Type 1 diabetes. A blood sugar spike report is a potential medical event, not a customer complaint. The EscalationService catches this at the infrastructure level — even if the LLM ignores the system prompt.

### Agent Orchestration

Each request flows through:

1. **Persist** user message to DB, increment turn count
2. **Pre-screen** for escalation (keyword + heuristic check)
3. **Build** system prompt with ticket context and retrieval instructions
4. **Stream** via Vercel AI SDK `streamText()` with tool definitions
5. **Execute** tool calls (order lookup, knowledge search, refund, escalate)
6. **Persist** assistant response on completion

The orchestrator caps at 5 tool-calling steps per turn to prevent runaway loops.

### Effect-ts Service Layer

Every service follows the same pattern: `Context.GenericTag` interface, `Layer.succeed` or `Layer.effect` implementation, composed into a single `AppLive` layer via `Layer.mergeAll`. The `ManagedRuntime` keeps the layer alive across requests (warm start).

```
AppLive = ChatServiceLive
        + EmbeddingServiceLive
        + RerankServiceLive
        + KnowledgeServiceLive (depends on Embedding + Rerank)
        + OrderServiceLive
        + TicketServiceLive
        + MessageServiceLive
        + EscalationServiceLive
```

This gives us typed errors, explicit dependency graphs, and testability via Layer swaps.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript (strict mode) |
| Service layer | Effect-ts (Context, Layer, ManagedRuntime) |
| AI runtime | Vercel AI SDK v6 (`streamText`, tool definitions) |
| Chat model | Ollama (qwen3:4b) via OpenAI-compatible API |
| Embeddings | Ollama (mxbai-embed-large, 1024 dimensions) |
| Database | Postgres 18 + pgvector (HNSW) + pg_trgm |
| ORM | Drizzle ORM (postgres-js driver) |
| Styling | Tailwind CSS v4 |

## Database Schema

```sql
customers        (id, email, name)
orders           (id [GL-XXXX], customer_id, status, tracking_url, product, qty, dates)
tickets          (id, customer_id, status, intent, confidence, turn_count, escalation_reason, timestamps)
messages         (id, ticket_id, role, content, tool_calls jsonb)
knowledge_articles (id, title, content, category)
knowledge_chunks   (id, article_id, chunk_index, text, embedding vector(1024))
  → HNSW index on embedding (cosine)
  → GIN index on text (trigram)
  → GIN index on title (trigram)
```

## Agent Tools

| Tool | Description |
|---|---|
| `lookupOrder(orderId)` | Queries the orders table, returns status + tracking URL |
| `searchKnowledge(query)` | Hybrid RAG retrieval: dense + lexical + RRF fusion |
| `initiateRefund(ticketId, reason)` | Marks ticket resolved, confirms refund |
| `escalateToHuman(ticketId, reason)` | Sets ticket to ESCALATED, disables chat input |

## Demo Scenarios

| Scenario | What it demonstrates |
|---|---|
| **Order Status** | Tool calling: `lookupOrder` fetches structured data from Postgres |
| **Refund Request** | Multi-step: `searchKnowledge` retrieves policy, agent reasons about eligibility, then `initiateRefund` |
| **Product Complaint** | Quality issue with unclear batch info triggers graceful escalation to a specialist for manual review |
| **Medical Escalation** | Safety-first: keyword detection triggers immediate `escalateToHuman`, bypassing normal flow |
| **Ambiguous Refund** | Policy reasoning: agent must cite the "change of mind" clause and explain limits |
| **Ingredient Lookup** | Hybrid RAG stress test: keyword-heavy query where trigram search outperforms pure vector |

## Running Locally

### Prerequisites

- Node.js 20+
- Postgres 14+ with [pgvector](https://github.com/pgvector/pgvector) extension
- [Ollama](https://ollama.com) with `qwen3:4b` and `mxbai-embed-large`

### Setup

```bash
# Install dependencies
npm install

# Pull Ollama models
ollama pull qwen3:4b
ollama pull mxbai-embed-large

# Configure environment
cp .env.local.example .env.local
# Edit .env.local with your DATABASE_URL

# Push schema + create indexes + seed data
npm run db:push
npm run db:seed

# Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment Variables

```
DATABASE_URL              # Postgres connection string
LLM_BASE_URL              # Ollama endpoint (default: http://127.0.0.1:11434/v1)
LLM_API_KEY               # API key (default: ollama)
LLM_MODEL                 # Chat model (default: qwen3:4b)
```

## Project Structure

```
src/
├── agents/
│   ├── orchestrator.ts      # Main agent loop (persist → escalate check → stream)
│   ├── tools.ts             # Vercel AI SDK tool definitions
│   └── system-prompt.ts     # Dynamic system prompt factory
├── services/
│   ├── runtime.ts           # AppLive composition + ManagedRuntime
│   ├── ChatService.ts       # OpenAI-compatible streaming wrapper
│   ├── KnowledgeService.ts  # Hybrid retrieval + RRF fusion + rerank
│   ├── EscalationService.ts # 4-signal priority escalation
│   ├── EmbeddingService.ts  # Ollama embedding client
│   └── ...                  # Ticket, Message, Order, Rerank services
├── db/
│   ├── schema.ts            # Drizzle schema (6 tables, 3 enums)
│   └── queries/             # Typed query functions (dense, lexical, CRUD)
├── app/
│   ├── page.tsx             # Landing: scenario picker
│   ├── chat/[ticketId]/     # Chat interface (streaming)
│   ├── dashboard/           # Human agent escalation dashboard
│   └── api/                 # REST endpoints (tickets, chat, admin)
└── lib/
    ├── knowledge-base.ts    # Article content + chunking
    ├── retrieval-sidecar.ts # Ollama embedding/rerank client
    └── constants.ts         # Thresholds, model names, dimensions
```

## Design Decisions

See [DESIGN.md](./DESIGN.md) for detailed rationale on:
- Why Effect-ts over raw async/await
- Why pgvector over a dedicated vector DB
- Why dual escalation logic (confidence + domain risk)
- Why GloGlo as the demo brand
- Prompt iteration log with before/after comparisons
