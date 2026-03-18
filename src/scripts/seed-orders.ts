import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema";

export async function seedOrders() {
  const sql = postgres(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  try {
  const customers = await db.query.customers.findMany();
  const byEmail = Object.fromEntries(customers.map((c) => [c.email, c.id]));

  const orderData = [
    {
      id: "GL-1234",
      customerId: byEmail["sarah.chen@example.com"],
      status: "shipped",
      trackingUrl: "https://track.example.com/GL-1234",
      productName: "GloGlo Chews - Citrus Burst (30ct)",
      quantity: 2,
      orderDate: new Date("2026-03-10"),
      estimatedDelivery: new Date("2026-03-19"),
    },
    {
      id: "GL-1235",
      customerId: byEmail["james.miller@example.com"],
      status: "delivered",
      trackingUrl: "https://track.example.com/GL-1235",
      productName: "GloGlo Chews - Berry Mix (30ct)",
      quantity: 1,
      orderDate: new Date("2026-02-28"),
      estimatedDelivery: new Date("2026-03-07"),
    },
    {
      id: "GL-1236",
      customerId: byEmail["priya.patel@example.com"],
      status: "delivered",
      trackingUrl: "https://track.example.com/GL-1236",
      productName: "GloGlo Chews - Citrus Burst (60ct)",
      quantity: 1,
      orderDate: new Date("2026-03-01"),
      estimatedDelivery: new Date("2026-03-08"),
    },
    {
      id: "GL-1237",
      customerId: byEmail["sarah.chen@example.com"],
      status: "processing",
      trackingUrl: null,
      productName: "GloGlo Chews - Tropical (30ct)",
      quantity: 3,
      orderDate: new Date("2026-03-15"),
      estimatedDelivery: new Date("2026-03-22"),
    },
    {
      id: "GL-1238",
      customerId: byEmail["james.miller@example.com"],
      status: "processing",
      trackingUrl: null,
      productName: "GloGlo Chews - Citrus Burst (30ct)",
      quantity: 1,
      orderDate: new Date("2026-03-14"),
      estimatedDelivery: new Date("2026-03-21"),
    },
  ];

  for (const o of orderData) {
    await db
      .insert(schema.orders)
      .values(o)
      .onConflictDoNothing({ target: schema.orders.id });
  }

  console.log(`Seeded ${orderData.length} orders.`);
  } finally {
    await sql.end();
  }
}
