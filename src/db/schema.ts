import {
  pgTable,
  pgEnum,
  text,
  varchar,
  integer,
  real,
  timestamp,
  jsonb,
  uuid,
  index,
  vector,
} from "drizzle-orm/pg-core";

// ─── Enums ───────────────────────────────────────────────

export const ticketStatusEnum = pgEnum("ticket_status", [
  "OPEN",
  "AGENT_HANDLING",
  "ESCALATED",
  "RESOLVED",
]);

export const intentCategoryEnum = pgEnum("intent_category", [
  "ORDER_STATUS",
  "REFUND_REQUEST",
  "PRODUCT_COMPLAINT",
  "GENERAL_INQUIRY",
  "UNKNOWN",
]);

export const messageRoleEnum = pgEnum("message_role", [
  "user",
  "assistant",
  "system",
  "tool",
]);

// ─── Tables ──────────────────────────────────────────────

export const customers = pgTable("customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orders = pgTable("orders", {
  id: varchar("id", { length: 50 }).primaryKey(), // e.g. "GL-1234"
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id),
  status: varchar("status", { length: 50 }).notNull(), // shipped, processing, delivered
  trackingUrl: text("tracking_url"),
  productName: varchar("product_name", { length: 255 }).notNull(),
  quantity: integer("quantity").notNull(),
  orderDate: timestamp("order_date").notNull(),
  estimatedDelivery: timestamp("estimated_delivery"),
  notes: text("notes"),
});

export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id),
  customerEmail: varchar("customer_email", { length: 255 }).notNull(),
  status: ticketStatusEnum("status").notNull().default("OPEN"),
  intentCategory: intentCategoryEnum("intent_category").default("UNKNOWN"),
  confidenceScore: real("confidence_score"),
  turnCount: integer("turn_count").notNull().default(0),
  escalationReason: text("escalation_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  escalatedAt: timestamp("escalated_at"),
  resolvedAt: timestamp("resolved_at"),
});

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    toolCalls: jsonb("tool_calls"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("idx_messages_ticket_id").on(table.ticketId)]
);

export const knowledgeArticles = pgTable("knowledge_articles", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const knowledgeChunks = pgTable(
  "knowledge_chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => knowledgeArticles.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    text: text("text").notNull(),
    embedding: vector("embedding", { dimensions: 1024 }),
  },
  (table) => [index("idx_chunks_article_id").on(table.articleId)]
);

// ─── Types ───────────────────────────────────────────────

export type Customer = typeof customers.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type KnowledgeArticle = typeof knowledgeArticles.$inferSelect;
export type KnowledgeChunk = typeof knowledgeChunks.$inferSelect;

export type NewTicket = typeof tickets.$inferInsert;
export type NewMessage = typeof messages.$inferInsert;
