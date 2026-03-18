import { type UIMessage, convertToModelMessages } from "ai";
import { runAgent } from "@/agents/orchestrator";

export async function POST(req: Request) {
  const { messages, ticketId }: { messages: UIMessage[]; ticketId?: string } =
    await req.json();

  // Convert UI messages to model messages for the agent
  const modelMessages = await convertToModelMessages(messages);

  const result = await runAgent({
    ticketId: ticketId ?? "unknown",
    messages: modelMessages,
  });

  if (result instanceof Response) {
    return result;
  }

  return result.toUIMessageStreamResponse();
}
