import { Context, Effect, Layer } from "effect";
import {
  embedDocumentsWithSidecar,
  embedQueryWithSidecar,
} from "@/lib/retrieval-sidecar";

export interface EmbeddingService {
  readonly embedQuery: (text: string) => Effect.Effect<number[], Error>;
  readonly embedDocument: (
    text: string,
    title?: string
  ) => Effect.Effect<number[], Error>;
  readonly embedDocuments: (
    documents: Array<{ text: string; title?: string }>
  ) => Effect.Effect<number[][], Error>;
}

export const EmbeddingService = Context.GenericTag<EmbeddingService>(
  "app/EmbeddingService"
);

export const EmbeddingServiceLive = Layer.succeed(EmbeddingService, {
  embedQuery: (text: string) =>
    Effect.tryPromise({
      try: () => embedQueryWithSidecar(text),
      catch: (error) => new Error(`Query embedding failed: ${error}`),
    }),

  embedDocument: (text: string, title?: string) =>
    Effect.tryPromise({
      try: async () => {
        const [embedding] = await embedDocumentsWithSidecar([{ text, title }]);
        return embedding;
      },
      catch: (error) => new Error(`Document embedding failed: ${error}`),
    }),

  embedDocuments: (documents) =>
    Effect.tryPromise({
      try: () => embedDocumentsWithSidecar(documents),
      catch: (error) => new Error(`Batch embedding failed: ${error}`),
    }),
});
