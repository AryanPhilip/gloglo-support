import { CHAT_BASE_URL } from "@/lib/constants";
import { formatDocumentForEmbedding } from "@/lib/knowledge-base";

const EMBED_MODEL = "mxbai-embed-large";
const OLLAMA_BASE = CHAT_BASE_URL.replace(/\/v1$/, "");

export interface SidecarDocumentInput {
  text: string;
  title?: string;
}

export interface RerankCandidateInput {
  id: string;
  articleTitle: string;
  text: string;
  fusionScore: number;
}

interface OllamaEmbedResponse {
  model: string;
  embeddings: number[][];
}

async function ollamaEmbed(inputs: string[]): Promise<number[][]> {
  const response = await fetch(`${OLLAMA_BASE}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: EMBED_MODEL, input: inputs }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Ollama embed failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as OllamaEmbedResponse;
  return data.embeddings;
}

export async function embedQueryWithSidecar(query: string): Promise<number[]> {
  const prefix = "Represent this sentence for searching relevant passages: ";
  const embeddings = await ollamaEmbed([prefix + query]);
  return embeddings[0] ?? [];
}

export async function embedDocumentsWithSidecar(
  documents: SidecarDocumentInput[]
): Promise<number[][]> {
  const texts = documents.map((doc) =>
    formatDocumentForEmbedding(doc.text, doc.title)
  );
  return ollamaEmbed(texts);
}

export async function rerankWithSidecar(
  _query: string,
  candidates: RerankCandidateInput[]
): Promise<Map<string, number>> {
  // Reranking requires the sidecar; gracefully return empty so fusion scores are used as-is.
  void candidates;
  return new Map();
}
