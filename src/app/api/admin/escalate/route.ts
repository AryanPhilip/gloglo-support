import { NextResponse } from "next/server";
import { Effect } from "effect";
import { appRuntime, TicketService } from "@/services/runtime";

export async function POST(req: Request) {
  try {
    const { ticketId } = await req.json();

    const program = Effect.gen(function* () {
      const ticketService = yield* TicketService;
      return yield* ticketService.updateStatus(ticketId, "RESOLVED", {
        resolvedAt: new Date(),
      });
    });

    const ticket = await appRuntime.runPromise(program);
    return NextResponse.json(ticket);
  } catch (error) {
    console.error("Failed to resolve ticket:", error);
    return NextResponse.json(
      { error: "Failed to resolve ticket" },
      { status: 500 }
    );
  }
}
