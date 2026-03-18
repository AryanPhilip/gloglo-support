import { tool } from "ai";
import { z } from "zod";
import { Effect } from "effect";
import {
  appRuntime,
  OrderService,
  KnowledgeService,
  TicketService,
} from "@/services/runtime";

export const agentTools = {
  lookupOrder: tool({
    description:
      "Look up the status and details of a GloGlo order by its order ID (e.g. GL-1234).",
    inputSchema: z.object({
      orderId: z
        .string()
        .describe("The order ID to look up, e.g. GL-1234"),
    }),
    execute: async ({ orderId }: { orderId: string }) => {
      const program = Effect.gen(function* () {
        const orderService = yield* OrderService;
        return yield* orderService.lookupOrder(orderId);
      });
      const order = await appRuntime.runPromise(program);
      if (!order) {
        return { found: false, message: `No order found with ID ${orderId}.` };
      }
      return {
        found: true,
        orderId: order.id,
        status: order.status,
        productName: order.productName,
        quantity: order.quantity,
        orderDate: order.orderDate,
        estimatedDelivery: order.estimatedDelivery,
        trackingUrl: order.trackingUrl,
      };
    },
  }),

  searchKnowledge: tool({
    description:
      "Search the GloGlo knowledge base using hybrid retrieval plus reranking. Use this for policies, shipping, ingredients, usage guidance, or any product-support detail that should be grounded in source material.",
    inputSchema: z.object({
      query: z
        .string()
        .describe("Search query to find relevant knowledge base articles"),
    }),
    execute: async ({ query }: { query: string }) => {
      const program = Effect.gen(function* () {
        const knowledgeService = yield* KnowledgeService;
        return yield* knowledgeService.retrieveRelevant(query, 3);
      });
      const chunks = await appRuntime.runPromise(program);
      return {
        results: chunks.map((c) => ({
          source: c.articleTitle,
          excerpt: c.text,
          score: Number(c.finalScore.toFixed(4)),
          retrievalMethod: c.retrievalMethod,
        })),
      };
    },
  }),

  initiateRefund: tool({
    description:
      "Initiate a refund for a customer ticket. Use this after confirming the refund is appropriate per GloGlo's refund policy.",
    inputSchema: z.object({
      ticketId: z.string().describe("The ticket ID to process the refund for"),
      reason: z.string().describe("The reason for the refund"),
    }),
    execute: async ({ ticketId, reason }: { ticketId: string; reason: string }) => {
      const program = Effect.gen(function* () {
        const ticketService = yield* TicketService;
        yield* ticketService.updateStatus(ticketId, "RESOLVED", {
          resolvedAt: new Date(),
        });
        return { success: true };
      });
      await appRuntime.runPromise(program);
      return {
        success: true,
        message: `Refund initiated for ticket ${ticketId}. Reason: ${reason}. The customer will receive their refund within 5-7 business days.`,
      };
    },
  }),

  escalateToHuman: tool({
    description:
      "Escalate the conversation to a specialist. Use this when the issue requires human judgment — especially for medical safety concerns, complex complaints, or when you are not confident in your response.",
    inputSchema: z.object({
      ticketId: z.string().describe("The ticket ID to escalate"),
      reason: z.string().describe("Why this ticket needs human review"),
    }),
    execute: async ({ ticketId, reason }: { ticketId: string; reason: string }) => {
      const program = Effect.gen(function* () {
        const ticketService = yield* TicketService;
        yield* ticketService.updateStatus(ticketId, "ESCALATED", {
          escalationReason: reason,
          escalatedAt: new Date(),
        });
        return { success: true };
      });
      await appRuntime.runPromise(program);
      return {
        escalated: true,
        message: `This conversation has been escalated to our support team. Reason: ${reason}. A specialist will follow up shortly.`,
      };
    },
  }),
};
