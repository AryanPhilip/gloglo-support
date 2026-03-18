import { eq } from "drizzle-orm";
import { db } from "..";
import { tickets, type NewTicket, type Ticket } from "../schema";

export async function createTicket(data: NewTicket): Promise<Ticket> {
  const [ticket] = await db.insert(tickets).values(data).returning();
  return ticket;
}

export async function getTicket(id: string): Promise<Ticket | undefined> {
  return db.query.tickets.findFirst({ where: eq(tickets.id, id) });
}

export async function updateTicket(
  id: string,
  data: Partial<Pick<Ticket, "status" | "intentCategory" | "confidenceScore" | "turnCount" | "escalationReason" | "escalatedAt" | "resolvedAt" | "updatedAt">>
): Promise<Ticket> {
  const [updated] = await db
    .update(tickets)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(tickets.id, id))
    .returning();
  return updated;
}

export async function getEscalatedTickets(): Promise<Ticket[]> {
  return db.query.tickets.findMany({
    where: eq(tickets.status, "ESCALATED"),
    orderBy: (t, { desc }) => [desc(t.escalatedAt)],
  });
}
