import { Context, Effect, Layer } from "effect";
import { rerankWithSidecar } from "@/lib/retrieval-sidecar";

export interface RerankCandidate {
  id: string;
  articleTitle: string;
  text: string;
  fusionScore: number;
}

export interface RerankService {
  readonly rerank: (
    query: string,
    candidates: RerankCandidate[]
  ) => Effect.Effect<Map<string, number>, Error>;
}

export const RerankService = Context.GenericTag<RerankService>(
  "app/RerankService"
);

export const RerankServiceLive = Layer.succeed(RerankService, {
  rerank: (query, candidates) =>
    Effect.tryPromise({
      try: () => rerankWithSidecar(query, candidates),
      catch: (error) => new Error(`Reranking failed: ${error}`),
    }),
});
