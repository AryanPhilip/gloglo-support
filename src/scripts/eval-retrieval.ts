import { config } from "dotenv";
config({ path: ".env.local" });

import OpenAI from "openai";
import evalSet from "@/evals/retrieval-eval-set.json";
import {
  OPENAI_BASELINE_DIMENSIONS,
  OPENAI_BASELINE_EMBEDDING_MODEL,
  RERANK_CANDIDATES,
} from "@/lib/constants";
import { buildKnowledgeChunks } from "@/lib/knowledge-base";
import {
  embedDocumentsWithSidecar,
  embedQueryWithSidecar,
  rerankWithSidecar,
} from "@/lib/retrieval-sidecar";

interface EvalQuery {
  id: string;
  query: string;
  expectedTitles: string[];
}

interface EvalChunk {
  id: string;
  articleTitle: string;
  articleCategory: string;
  chunkIndex: number;
  text: string;
}

interface ScoredChunk extends EvalChunk {
  score: number;
}

type VariantName =
  | "openai-baseline"
  | "qwen-dense"
  | "qwen-hybrid"
  | "qwen-hybrid-rerank";

const corpus: EvalChunk[] = buildKnowledgeChunks().map((chunk) => ({
  id: `${chunk.articleTitle}:${chunk.chunkIndex}`,
  articleTitle: chunk.articleTitle,
  articleCategory: chunk.articleCategory,
  chunkIndex: chunk.chunkIndex,
  text: chunk.text,
}));

async function main() {
  const qwenDocEmbeddings = await embedDocumentsWithSidecar(
    corpus.map((chunk) => ({
      text: chunk.text,
      title: chunk.articleTitle,
    }))
  );

  await runVariant("qwen-dense", async (query) => {
    const queryEmbedding = await embedQueryWithSidecar(query);
    return rankDense(queryEmbedding, qwenDocEmbeddings, corpus, 3);
  });

  await runVariant("qwen-hybrid", async (query) => {
    const queryEmbedding = await embedQueryWithSidecar(query);
    const dense = rankDense(queryEmbedding, qwenDocEmbeddings, corpus, 12);
    const lexical = rankLexical(query, corpus, 12);
    return fuseRankings(dense, lexical).slice(0, 3);
  });

  await runVariant("qwen-hybrid-rerank", async (query) => {
    const queryEmbedding = await embedQueryWithSidecar(query);
    const dense = rankDense(queryEmbedding, qwenDocEmbeddings, corpus, 12);
    const lexical = rankLexical(query, corpus, 12);
    const fused = fuseRankings(dense, lexical);
    const rerankInput = fused.slice(0, RERANK_CANDIDATES).map((candidate) => ({
      id: candidate.id,
      articleTitle: candidate.articleTitle,
      text: candidate.text,
      fusionScore: candidate.score,
    }));
    const rerankScores = await rerankWithSidecar(query, rerankInput);

    return fused
      .map((candidate) => ({
        ...candidate,
        score: rerankScores.get(candidate.id) ?? candidate.score,
      }))
      .sort((left, right) => right.score - left.score)
      .slice(0, 3);
  });

  if (process.env.OPENAI_API_KEY) {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const openaiDocEmbeddings = await embedCorpusWithOpenAI(openai);

    await runVariant("openai-baseline", async (query) => {
      const response = await openai.embeddings.create({
        model: OPENAI_BASELINE_EMBEDDING_MODEL,
        input: query,
        dimensions: OPENAI_BASELINE_DIMENSIONS,
      });
      return rankDense(
        response.data[0].embedding,
        openaiDocEmbeddings,
        corpus,
        3
      );
    });
  } else {
    console.log("\nSkipping openai-baseline: OPENAI_API_KEY not set.");
  }
}

async function runVariant(
  variant: VariantName,
  search: (query: string) => Promise<ScoredChunk[]>
) {
  const summaries = [];

  for (const item of evalSet as EvalQuery[]) {
    const results = await search(item.query);
    const top1 = results[0]?.articleTitle;
    const hit1 = top1 ? item.expectedTitles.includes(top1) : false;
    const hit3 = results
      .slice(0, 3)
      .some((result) => item.expectedTitles.includes(result.articleTitle));
    const reciprocalRank = computeReciprocalRank(results, item.expectedTitles);

    summaries.push({
      id: item.id,
      query: item.query,
      top1,
      hit1,
      hit3,
      reciprocalRank,
      wrongPolicy: !hit1,
    });
  }

  const total = summaries.length;
  const hit1 = summaries.filter((item) => item.hit1).length / total;
  const hit3 = summaries.filter((item) => item.hit3).length / total;
  const mrr =
    summaries.reduce((sum, item) => sum + item.reciprocalRank, 0) / total;
  const wrongPolicyRate =
    summaries.filter((item) => item.wrongPolicy).length / total;

  console.log(`\n=== ${variant} ===`);
  console.log(`hit@1: ${(hit1 * 100).toFixed(1)}%`);
  console.log(`hit@3: ${(hit3 * 100).toFixed(1)}%`);
  console.log(`MRR: ${mrr.toFixed(3)}`);
  console.log(`wrong-policy rate: ${(wrongPolicyRate * 100).toFixed(1)}%`);

  const misses = summaries.filter((item) => !item.hit1).slice(0, 5);
  if (misses.length > 0) {
    console.log("Sample misses:");
    misses.forEach((item) => {
      console.log(`- ${item.id}: top1=${item.top1 ?? "none"} | ${item.query}`);
    });
  }
}

function rankDense(
  queryEmbedding: number[],
  documentEmbeddings: number[][],
  documents: EvalChunk[],
  limit: number
): ScoredChunk[] {
  return documents
    .map((document, index) => ({
      ...document,
      score: cosineSimilarity(queryEmbedding, documentEmbeddings[index]),
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

function rankLexical(
  query: string,
  documents: EvalChunk[],
  limit: number
): ScoredChunk[] {
  return documents
    .map((document) => {
      const haystack = `${document.articleTitle} ${document.text}`.toLowerCase();
      const queryLower = query.toLowerCase();
      const tokenScore = tokenOverlap(queryLower, haystack);
      const trigramScore = trigramDice(queryLower, haystack);
      return {
        ...document,
        score: tokenScore * 0.8 + trigramScore * 0.2,
      };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

function fuseRankings(
  dense: ScoredChunk[],
  lexical: ScoredChunk[]
): ScoredChunk[] {
  const fused = new Map<string, ScoredChunk>();

  dense.forEach((candidate, index) => {
    fused.set(candidate.id, {
      ...candidate,
      score: reciprocalRank(index),
    });
  });

  lexical.forEach((candidate, index) => {
    const existing = fused.get(candidate.id);
    fused.set(candidate.id, {
      ...candidate,
      score: (existing?.score ?? 0) + reciprocalRank(index),
    });
  });

  return Array.from(fused.values()).sort((left, right) => right.score - left.score);
}

function computeReciprocalRank(
  results: ScoredChunk[],
  expectedTitles: string[]
) {
  const index = results.findIndex((result) =>
    expectedTitles.includes(result.articleTitle)
  );
  return index === -1 ? 0 : 1 / (index + 1);
}

function reciprocalRank(index: number) {
  return 1 / (60 + index + 1);
}

function cosineSimilarity(left: number[], right: number[]) {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;

  for (let index = 0; index < left.length; index++) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    dot += a * b;
    leftNorm += a * a;
    rightNorm += b * b;
  }

  if (!leftNorm || !rightNorm) {
    return 0;
  }

  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

function tokenOverlap(query: string, document: string) {
  const queryTokens = new Set(tokenize(query));
  const documentTokens = new Set(tokenize(document));
  let overlap = 0;

  queryTokens.forEach((token) => {
    if (documentTokens.has(token)) {
      overlap += 1;
    }
  });

  return queryTokens.size === 0 ? 0 : overlap / queryTokens.size;
}

function tokenize(value: string) {
  return value
    .split(/[^a-z0-9]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function trigramDice(left: string, right: string) {
  const leftTrigrams = buildTrigrams(left);
  const rightTrigrams = buildTrigrams(right);
  let overlap = 0;

  leftTrigrams.forEach((trigram) => {
    if (rightTrigrams.has(trigram)) {
      overlap += 1;
    }
  });

  const denominator = leftTrigrams.size + rightTrigrams.size;
  return denominator === 0 ? 0 : (2 * overlap) / denominator;
}

function buildTrigrams(value: string) {
  const normalized = `  ${value.toLowerCase()}  `;
  const trigrams = new Set<string>();

  for (let index = 0; index < normalized.length - 2; index++) {
    trigrams.add(normalized.slice(index, index + 3));
  }

  return trigrams;
}

async function embedCorpusWithOpenAI(openai: OpenAI) {
  const response = await openai.embeddings.create({
    model: OPENAI_BASELINE_EMBEDDING_MODEL,
    input: corpus.map((chunk) => chunk.text),
    dimensions: OPENAI_BASELINE_DIMENSIONS,
  });

  return response.data.map((item) => item.embedding);
}

main().catch((error) => {
  console.error("Retrieval evaluation failed:", error);
  process.exit(1);
});
