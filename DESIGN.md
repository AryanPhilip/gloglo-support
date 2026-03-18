# Design Decisions

Architecture choices and the reasoning behind them. This isn't documentation for documentation's sake — it's a record of tradeoffs made deliberately.

---

## Why Effect-ts

Effect gives us typed errors, dependency injection, and concurrency primitives in one package. In a support agent system, you need all three:

- **Typed errors**: When an order lookup fails vs. when the retrieval sidecar is down, the caller needs to know which it is. Effect's `Effect<A, E, R>` makes this explicit in the type signature.
- **Dependency injection via Layers**: Every service (Chat, Embedding, Rerank, Knowledge, Order, Ticket, Message, Escalation) is a tagged interface with a Layer implementation. This means swapping from one OpenAI-compatible chat endpoint or retrieval stack to another is a one-line Layer swap, not a refactor. It also makes testing trivial — inject mock layers.
- **Concurrency**: Effect's fiber-based runtime lets us run embedding + knowledge retrieval in parallel without callback hell. This matters in production when you're handling hundreds of concurrent support conversations.

## Why pgvector over a Dedicated Vector DB

A dedicated vector database (Pinecone, Weaviate, Qdrant) adds operational complexity without proportional benefit at GloGlo's scale:

- The knowledge base is ~5 articles, ~15 chunks. pgvector handles this in single-digit milliseconds.
- Postgres transactions mean we can atomically insert a knowledge article and its embeddings in one transaction. With a separate vector DB, you need eventual consistency or two-phase commits.
- One fewer service to manage, one fewer set of credentials, one fewer point of failure.
- pgvector's HNSW index scales to millions of vectors. If GloGlo's knowledge base grows 100x, pgvector still handles it.

The right time to move to a dedicated vector DB is when you need features like namespace isolation or real-time indexing at >10K writes/sec. Hybrid search is already covered here by combining pgvector with Postgres lexical search.

## Why Dual Escalation Logic (Confidence + Domain Risk)

Most demo agents escalate on a single signal: LLM confidence. That's insufficient for a medical product.

Our escalation service evaluates four signals in priority order:

1. **Medical safety keywords** — immediate escalation, no exceptions. GloGlo is consumed by people with Type 1 diabetes. A blood sugar spike report isn't a customer complaint; it's a potential medical event.
2. **Low confidence score** (<0.6) — the agent isn't sure it can help.
3. **Out of scope intent** — the question has nothing to do with GloGlo.
4. **Max turns exceeded** (>8) — the conversation is going in circles.

Signal 1 is the critical differentiator. When you operate in healthcare-adjacent products, safety-first escalation isn't a feature — it's a requirement.

## Agent Architecture: Orchestrator Pattern

The agent uses a simple but production-ready orchestrator pattern:

```
User Message
  → Persist to DB + Update Turn Count
  → Evaluate Pre-emptive Escalation
  → Build System Prompt (with ticket context)
  → streamText (OpenAI-compatible Qwen + Tools)
    → Agent decides: use tool or respond
    → If tool: execute, feed result back, continue
    → If done: persist response, return stream
```

This is deliberately simpler than a multi-agent supervisor pattern. A support agent for a single brand doesn't need agent routing — it needs reliable tool use and clean escalation.

---

## Prompt Iteration Log

### Refund Scenario

**V1 — Naive prompt:**
"You are a helpful support agent. Help the customer with their request."

Problem: Agent would approve refunds without checking the policy, or ask the customer to "check the website."

**V2 — Added tool instructions:**
"Always use the searchKnowledge tool before initiating a refund."

Problem: Agent would search knowledge but not cite the policy in its response. Customer had no idea why the refund was approved or denied.

**V3 — Final (current):**
"Use the searchKnowledge tool first to check the refund policy before initiating any refund. Only use the initiateRefund tool after confirming the request meets the policy criteria."

Result: Agent searches policy, explains what the policy says, confirms eligibility, then initiates. Clean multi-step reasoning visible to the customer.

### Medical Escalation Scenario

**V1:** Relied on LLM to detect medical context organically.

Problem: LLM sometimes tried to be helpful ("I'm sorry to hear that, let me look up our product ingredients...") instead of immediately escalating. Unacceptable.

**V2 (current):** Keyword-based pre-screening in EscalationService + explicit system prompt instruction to NEVER give medical advice and ALWAYS escalate.

Result: 100% reliable escalation on medical keywords. Defense in depth — even if the LLM ignores the system prompt, the EscalationService catches it at the infrastructure level.
