import { Context, Effect, Layer } from "effect";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, type Order } from "@/db/schema";

export interface OrderService {
  readonly lookupOrder: (orderId: string) => Effect.Effect<Order | null, Error>;
}

export const OrderService = Context.GenericTag<OrderService>(
  "app/OrderService"
);

export const OrderServiceLive = Layer.succeed(OrderService, {
  lookupOrder: (orderId: string) =>
    Effect.tryPromise({
      try: async () => {
        const order = await db.query.orders.findFirst({
          where: eq(orders.id, orderId),
        });
        return order ?? null;
      },
      catch: (error) => new Error(`Order lookup failed: ${error}`),
    }),
});
