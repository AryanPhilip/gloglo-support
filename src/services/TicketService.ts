import { Context, Effect, Layer } from "effect";
import {
  createTicket,
  getTicket,
  updateTicket,
} from "@/db/queries/tickets";
import type { Ticket, NewTicket } from "@/db/schema";

export interface TicketService {
  readonly create: (data: NewTicket) => Effect.Effect<Ticket, Error>;
  readonly get: (id: string) => Effect.Effect<Ticket | undefined, Error>;
  readonly updateStatus: (
    id: string,
    status: Ticket["status"],
    extra?: Partial<Pick<Ticket, "escalationReason" | "escalatedAt" | "resolvedAt" | "intentCategory" | "confidenceScore">>
  ) => Effect.Effect<Ticket, Error>;
  readonly incrementTurnCount: (id: string, current: number) => Effect.Effect<Ticket, Error>;
}

export const TicketService = Context.GenericTag<TicketService>(
  "app/TicketService"
);

export const TicketServiceLive = Layer.succeed(TicketService, {
  create: (data: NewTicket) =>
    Effect.tryPromise({
      try: () => createTicket(data),
      catch: (error) => new Error(`Ticket creation failed: ${error}`),
    }),

  get: (id: string) =>
    Effect.tryPromise({
      try: () => getTicket(id),
      catch: (error) => new Error(`Ticket fetch failed: ${error}`),
    }),

  updateStatus: (id, status, extra = {}) =>
    Effect.tryPromise({
      try: () => updateTicket(id, { status, ...extra }),
      catch: (error) => new Error(`Ticket update failed: ${error}`),
    }),

  incrementTurnCount: (id, current) =>
    Effect.tryPromise({
      try: () => updateTicket(id, { turnCount: current + 1 }),
      catch: (error) => new Error(`Turn count update failed: ${error}`),
    }),
});
