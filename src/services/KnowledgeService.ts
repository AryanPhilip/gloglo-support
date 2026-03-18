import { Context, Effect, Layer } from "effect";
import { EmbeddingService } from "./EmbeddingService";
import { RerankService } from "./RerankService";
import {
  retrieveDenseChunks,
  retrieveLexicalChunks,
  type DenseRetrievedChunk,
  type LexicalRetrievedChunk,
  type RetrievedChunk,
} from "@/db/queries/knowledge";
import {
  DENSE_CANDIDATES,
  LEXICAL_CANDIDATES,
  RAG_TOP_K,
  RERANK_CANDIDATES,
} from "@/lib/constants";

const RRF_K = 60;

export interface KnowledgeService {
  readonly retrieveRelevant: (
    query: string,
    topK?: number
  ) => Effect.Effect<RetrievedChunk[], Error>;
}

export const KnowledgeService = Context.GenericTag<KnowledgeService>(
  "app/KnowledgeService"
);

export const KnowledgeServiceLive = Layer.effect(
  KnowledgeService,
  Effect.gen(function* () {
    const embeddingService = yield* EmbeddingService;
    const rerankService = yield* RerankService;

    return {
      retrieveRelevant: (query: string, topK: number = RAG_TOP_K) =>
        Effect.gen(function* () {
          const embedding = yield* embeddingService.embedQuery(query);
          const dense = yield* Effect.tryPromise({
            try: () => retrieveDenseChunks(embedding, DENSE_CANDIDATES),
            catch: (error) =>
              new Error(`Dense knowledge retrieval failed: ${error}`),
          });
          const lexical = yield* Effect.tryPromise({
            try: () => retrieveLexicalChunks(query, LEXICAL_CANDIDATES),
            catch: (error) =>
              new Error(`Lexical knowledge retrieval failed: ${error}`),
          });

          const fused = fuseCandidates(dense, lexical);
          if (fused.length === 0) {
            return [];
          }

          const rerankSet = fused.slice(0, RERANK_CANDIDATES);
          const rerankScores = yield* rerankService
            .rerank(
              query,
              rerankSet.map((candidate) => ({
                id: candidate.chunkId,
                articleTitle: candidate.articleTitle,
                text: candidate.text,
                fusionScore: candidate.fusionScore,
              }))
            )
            .pipe(Effect.catchAll(() => Effect.succeed(new Map<string, number>())));

          const reranked = fused
            .map((candidate) => {
              const rerankScore = rerankScores.get(candidate.chunkId);
              return rerankScore === undefined
                ? candidate
                : {
                    ...candidate,
                    rerankScore,
                    finalScore: rerankScore,
                    retrievalMethod: "hybrid-rerank" as const,
                  };
            })
            .sort((left, right) => right.finalScore - left.finalScore);

          return reranked.slice(0, topK);
        }),
    };
  })
);

function fuseCandidates(
  dense: DenseRetrievedChunk[],
  lexical: LexicalRetrievedChunk[]
): RetrievedChunk[] {
  const byChunk = new Map<string, RetrievedChunk>();

  dense.forEach((candidate, index) => {
    const existing = byChunk.get(candidate.chunkId);
    const fusionScore = reciprocalRank(index);
    byChunk.set(candidate.chunkId, {
      chunkId: candidate.chunkId,
      articleId: candidate.articleId,
      chunkIndex: candidate.chunkIndex,
      text: candidate.text,
      articleTitle: candidate.articleTitle,
      articleCategory: candidate.articleCategory,
      denseScore: candidate.denseScore,
      lexicalScore: existing?.lexicalScore,
      fusionScore: (existing?.fusionScore ?? 0) + fusionScore,
      finalScore: (existing?.fusionScore ?? 0) + fusionScore,
      retrievalMethod: existing ? "hybrid" : "dense",
    });
  });

  lexical.forEach((candidate, index) => {
    const existing = byChunk.get(candidate.chunkId);
    const fusionScore = reciprocalRank(index);
    byChunk.set(candidate.chunkId, {
      chunkId: candidate.chunkId,
      articleId: candidate.articleId,
      chunkIndex: candidate.chunkIndex,
      text: candidate.text,
      articleTitle: candidate.articleTitle,
      articleCategory: candidate.articleCategory,
      denseScore: existing?.denseScore,
      lexicalScore: candidate.lexicalScore,
      fusionScore: (existing?.fusionScore ?? 0) + fusionScore,
      finalScore: (existing?.fusionScore ?? 0) + fusionScore,
      retrievalMethod: existing ? "hybrid" : "lexical",
    });
  });

  return Array.from(byChunk.values()).sort(
    (left, right) => right.fusionScore - left.fusionScore
  );
}

function reciprocalRank(rankIndex: number) {
  return 1 / (RRF_K + rankIndex + 1);
}
