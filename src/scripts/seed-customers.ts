import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema";

export async function seedCustomers() {
  const sql = postgres(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  try {
    const customerData = [
      { email: "sarah.chen@example.com", name: "Sarah Chen" },
      { email: "james.miller@example.com", name: "James Miller" },
      { email: "priya.patel@example.com", name: "Priya Patel" },
    ];

    for (const c of customerData) {
      await db
        .insert(schema.customers)
        .values(c)
        .onConflictDoNothing({ target: schema.customers.email });
    }

    console.log(`Seeded ${customerData.length} customers.`);
  } finally {
    await sql.end();
  }
}
