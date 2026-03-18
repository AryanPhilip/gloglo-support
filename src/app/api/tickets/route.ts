import { NextResponse } from "next/server";
import { Effect } from "effect";
import { appRuntime, TicketService } from "@/services/runtime";
import { db } from "@/db";
import { customers, tickets } from "@/db/schema";
import { eq } from "drizzle-orm";
import { classifySupportIntent } from "@/lib/intent-classifier";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const status = url.searchParams.get("status");

    if (status === "ESCALATED") {
      const escalated = await db.query.tickets.findMany({
        where: eq(tickets.status, "ESCALATED"),
        orderBy: (t, { desc }) => [desc(t.escalatedAt)],
      });
      return NextResponse.json({ tickets: escalated });
    }

    const all = await db.query.tickets.findMany({
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
    return NextResponse.json({ tickets: all });
  } catch (error) {
    console.error("Failed to list tickets:", error);
    return NextResponse.json({ error: "Failed to list tickets" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const {
      customerEmail,
      initialMessage,
    }: { customerEmail: string; initialMessage?: string } = await req.json();
    const classification = classifySupportIntent(initialMessage ?? "");

    // Look up or create a customer
    let customer = await db.query.customers.findFirst({
      where: eq(customers.email, customerEmail),
    });

    if (!customer) {
      const [created] = await db
        .insert(customers)
        .values({
          email: customerEmail,
          name: customerEmail.split("@")[0],
        })
        .returning();
      customer = created;
    }

    // Create ticket via Effect service
    const program = Effect.gen(function* () {
      const ticketService = yield* TicketService;
      const ticket = yield* ticketService.create({
        customerId: customer.id,
        customerEmail,
        status: "OPEN",
        intentCategory: classification.intentCategory,
        confidenceScore: classification.confidenceScore,
      });
      return ticket;
    });

    const ticket = await appRuntime.runPromise(program);

    return NextResponse.json({ ticketId: ticket.id }, { status: 201 });
  } catch (error) {
    console.error("Failed to create ticket:", error);
    return NextResponse.json(
      { error: "Failed to create ticket" },
      { status: 500 }
    );
  }
}
