import { ChatService, ChatServiceLive } from "./ChatService";
import { Layer, ManagedRuntime } from "effect";
import { EmbeddingService, EmbeddingServiceLive } from "./EmbeddingService";
import { KnowledgeService, KnowledgeServiceLive } from "./KnowledgeService";
import { OrderService, OrderServiceLive } from "./OrderService";
import { TicketService, TicketServiceLive } from "./TicketService";
import { MessageService, MessageServiceLive } from "./MessageService";
import { EscalationService, EscalationServiceLive } from "./EscalationService";
import { RerankService, RerankServiceLive } from "./RerankService";

// Compose all service layers into a single application layer.
// KnowledgeServiceLive depends on EmbeddingServiceLive and RerankServiceLive.
const KnowledgeWithDeps = KnowledgeServiceLive.pipe(
  Layer.provide(Layer.mergeAll(EmbeddingServiceLive, RerankServiceLive))
);

export const AppLive = Layer.mergeAll(
  ChatServiceLive,
  EmbeddingServiceLive,
  RerankServiceLive,
  KnowledgeWithDeps,
  OrderServiceLive,
  TicketServiceLive,
  MessageServiceLive,
  EscalationServiceLive
);

// A ManagedRuntime that can be used from Next.js API routes.
// It keeps the layer alive across requests (warm start).
export const appRuntime = ManagedRuntime.make(AppLive);

// Re-export service tags for convenience in route handlers.
export {
  ChatService,
  EmbeddingService,
  KnowledgeService,
  OrderService,
  TicketService,
  MessageService,
  EscalationService,
  RerankService,
};
