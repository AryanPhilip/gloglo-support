export const ESCALATION_THRESHOLD = 0.6;
export const MAX_TURNS = 8;
export const CHAT_BASE_URL =
  process.env.LLM_BASE_URL ?? "http://127.0.0.1:11434/v1";
export const CHAT_API_KEY = process.env.LLM_API_KEY ?? "ollama";
export const LLM_MODEL =
  process.env.LLM_MODEL ?? "Qwen/Qwen3-4B-Instruct-2507";

export const RETRIEVAL_SIDECAR_URL =
  process.env.RETRIEVAL_SIDECAR_URL ?? "http://127.0.0.1:8001";
export const RETRIEVAL_EMBEDDING_MODEL =
  process.env.RETRIEVAL_EMBEDDING_MODEL ?? "Qwen/Qwen3-Embedding-0.6B";
export const RETRIEVAL_RERANKER_MODEL =
  process.env.RETRIEVAL_RERANKER_MODEL ?? "Qwen/Qwen3-Reranker-0.6B";
export const RETRIEVAL_QUERY_INSTRUCTION =
  process.env.RETRIEVAL_QUERY_INSTRUCTION ??
  "Given a customer support question, retrieve the most relevant GloGlo policy, shipping, product, safety, or usage passages.";

export const EMBEDDING_DIMENSIONS = 1024;
export const DENSE_CANDIDATES = 12;
export const LEXICAL_CANDIDATES = 12;
export const RERANK_CANDIDATES = 6;
export const RERANK_CANDIDATES_FALLBACK = 4;
export const RAG_TOP_K = 3;

export const OPENAI_BASELINE_EMBEDDING_MODEL = "text-embedding-3-small";
export const OPENAI_BASELINE_DIMENSIONS = 1536;
