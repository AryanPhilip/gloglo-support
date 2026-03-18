import { eq, asc } from "drizzle-orm";
import { db } from "..";
import { messages, type NewMessage, type Message } from "../schema";

export async function addMessage(data: NewMessage): Promise<Message> {
  const [msg] = await db.insert(messages).values(data).returning();
  return msg;
}

export async function getConversation(ticketId: string): Promise<Message[]> {
  return db.query.messages.findMany({
    where: eq(messages.ticketId, ticketId),
    orderBy: [asc(messages.createdAt)],
  });
}
