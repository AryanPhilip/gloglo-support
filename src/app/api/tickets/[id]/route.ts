import { NextResponse } from "next/server";
import { Effect } from "effect";
import { appRuntime, TicketService, MessageService } from "@/services/runtime";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const program = Effect.gen(function* () {
      const ticketService = yield* TicketService;
      const messageService = yield* MessageService;

      const ticket = yield* ticketService.get(id);
      if (!ticket) return null;

      const messages = yield* messageService.getHistory(id);
      return { ticket, messages };
    });

    const result = await appRuntime.runPromise(program);
    if (!result) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch ticket:", error);
    return NextResponse.json(
      { error: "Failed to fetch ticket" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { status, ...extra } = await req.json();

    const program = Effect.gen(function* () {
      const ticketService = yield* TicketService;
      return yield* ticketService.updateStatus(id, status, extra);
    });

    const ticket = await appRuntime.runPromise(program);
    return NextResponse.json(ticket);
  } catch (error) {
    console.error("Failed to update ticket:", error);
    return NextResponse.json(
      { error: "Failed to update ticket" },
      { status: 500 }
    );
  }
}
