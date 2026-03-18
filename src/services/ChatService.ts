import { createOpenAI } from "@ai-sdk/openai";
import {
  streamText,
  type ModelMessage,
  type ToolSet,
} from "ai";
import { Context, Layer } from "effect";
import { CHAT_API_KEY, CHAT_BASE_URL, LLM_MODEL } from "@/lib/constants";

interface ChatStreamInput {
  system: string;
  messages: ModelMessage[];
  tools: ToolSet;
  stopWhen?: Parameters<typeof streamText>[0]["stopWhen"];
  onFinish?: Parameters<typeof streamText>[0]["onFinish"];
}

export interface ChatService {
  readonly stream: (input: ChatStreamInput) => ReturnType<typeof streamText>;
}

export const ChatService = Context.GenericTag<ChatService>("app/ChatService");

const openaiCompatible = createOpenAI({
  apiKey: CHAT_API_KEY,
  baseURL: CHAT_BASE_URL,
} as Parameters<typeof createOpenAI>[0]);

export const ChatServiceLive = Layer.succeed(ChatService, {
  stream: ({ system, messages, tools, stopWhen, onFinish }) =>
    streamText({
      model: openaiCompatible.chat(LLM_MODEL),
      system,
      messages,
      tools,
      stopWhen,
      onFinish,
    }),
});
