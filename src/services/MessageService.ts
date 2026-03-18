import { Context, Effect, Layer } from "effect";
import { addMessage, getConversation } from "@/db/queries/messages";
import type { Message, NewMessage } from "@/db/schema";

export interface MessageService {
  readonly add: (data: NewMessage) => Effect.Effect<Message, Error>;
  readonly getHistory: (ticketId: string) => Effect.Effect<Message[], Error>;
}

export const MessageService = Context.GenericTag<MessageService>(
  "app/MessageService"
);

export const MessageServiceLive = Layer.succeed(MessageService, {
  add: (data: NewMessage) =>
    Effect.tryPromise({
      try: () => addMessage(data),
      catch: (error) => new Error(`Message save failed: ${error}`),
    }),

  getHistory: (ticketId: string) =>
    Effect.tryPromise({
      try: () => getConversation(ticketId),
      catch: (error) => new Error(`Message fetch failed: ${error}`),
    }),
});
