import { config } from "dotenv";
config({ path: ".env.local" });

import { seedCustomers } from "./seed-customers";
import { seedOrders } from "./seed-orders";
import { seedKnowledge } from "./seed-knowledge";
import { prepareDb } from "./prepare-db";
import { closeDb } from "../db";

async function main() {
  console.log("Seeding database...\n");

  console.log("0. Prepare retrieval indexes");
  await prepareDb();
  await closeDb();

  console.log("1. Customers");
  await seedCustomers();

  console.log("\n2. Orders");
  await seedOrders();

  console.log("\n3. Knowledge base (embedding articles)");
  await seedKnowledge();

  console.log("\nDone.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
