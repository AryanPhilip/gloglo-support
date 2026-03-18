import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type ModelMessage,
  stepCountIs,
} from "ai";
import { Effect } from "effect";
import { agentTools } from "./tools";
import { buildSystemPrompt } from "./system-prompt";
import {
  appRuntime,
  ChatService,
  TicketService,
  MessageService,
  EscalationService,
} from "@/services/runtime";

interface OrchestratorInput {
  ticketId: string;
  messages: ModelMessage[];
}

interface PreTurnEscalationResult {
  shouldRespondImmediately: boolean;
  message?: string;
}

function extractMessageText(message: ModelMessage | undefined): string {
  if (!message) return "";
  if (typeof message.content === "string") return message.content;

  return message.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n");
}

export async function runAgent({ ticketId, messages }: OrchestratorInput) {
  // Pre-turn: persist the latest user message + update ticket
  const lastUserMessage = messages[messages.length - 1];
  if (lastUserMessage?.role === "user") {
    const content = extractMessageText(lastUserMessage);
    const preTurnResult = await persistAndEvaluate(ticketId, content);
    const escalationMessage = preTurnResult.message;

    if (preTurnResult.shouldRespondImmediately && escalationMessage) {
      return createUIMessageStreamResponse({
        stream: createUIMessageStream({
          execute({ writer }) {
            writer.write({
              type: "text-start",
              id: `escalation-${ticketId}`,
            });
            writer.write({
              type: "text-delta",
              id: `escalation-${ticketId}`,
              delta: escalationMessage,
            });
            writer.write({
              type: "text-end",
              id: `escalation-${ticketId}`,
            });
          },
        }),
      });
    }
  }

  const systemPrompt = buildSystemPrompt(ticketId);

  const result = await appRuntime.runPromise(
    Effect.gen(function* () {
      const chatService = yield* ChatService;

      return chatService.stream({
        system: systemPrompt,
        messages,
        tools: agentTools,
        stopWhen: stepCountIs(5),
        onFinish: async ({ text, toolCalls }) => {
          if (!text) return;

          const program = Effect.gen(function* () {
            const messageService = yield* MessageService;
            yield* messageService.add({
              ticketId,
              role: "assistant",
              content: text,
              toolCalls: toolCalls?.length ? toolCalls : undefined,
            });
          });
          await appRuntime.runPromise(program);
        },
      });
    })
  );

  return result;
}

async function persistAndEvaluate(ticketId: string, userMessage: string) {
  const program = Effect.gen(function* () {
    const ticketService = yield* TicketService;
    const messageService = yield* MessageService;
    const escalationService = yield* EscalationService;

    // Save user message
    yield* messageService.add({
      ticketId,
      role: "user",
      content: userMessage,
    });

    // Get current ticket state
    const ticket = yield* ticketService.get(ticketId);
    if (!ticket) {
      return {
        shouldRespondImmediately: false,
      } satisfies PreTurnEscalationResult;
    }

    // Update turn count
    yield* ticketService.incrementTurnCount(ticketId, ticket.turnCount);

    // Evaluate escalation pre-emptively (agent can also call escalateToHuman tool)
    const decision = yield* escalationService.evaluate({
      intent: ticket.intentCategory ?? "UNKNOWN",
      confidenceScore: ticket.confidenceScore ?? 1,
      turnCount: ticket.turnCount + 1,
      lastMessage: userMessage,
    });

    // Update ticket status to AGENT_HANDLING if still OPEN
    if (ticket.status === "OPEN") {
      yield* ticketService.updateStatus(ticketId, "AGENT_HANDLING");
    }

    if (decision.shouldEscalate && decision.reason) {
      const reason = decision.reason.replace(/_/g, " ");
      yield* ticketService.updateStatus(ticketId, "ESCALATED", {
        escalationReason: decision.reason,
        escalatedAt: new Date(),
      });

      const content = `Thanks for flagging this. I’m escalating your case to a specialist because it requires additional review (${reason}). A team member will follow up shortly.`;

      yield* messageService.add({
        ticketId,
        role: "assistant",
        content,
      });

      return {
        shouldRespondImmediately: true,
        message: content,
      } satisfies PreTurnEscalationResult;
    }

    return {
      shouldRespondImmediately: false,
    } satisfies PreTurnEscalationResult;
  });

  return appRuntime.runPromise(program);
}
