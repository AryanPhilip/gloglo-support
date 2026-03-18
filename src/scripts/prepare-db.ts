import { config } from "dotenv";
config({ path: ".env.local" });

import { db } from "@/db";
import { sql } from "drizzle-orm";

export async function prepareDb() {
  console.log("Preparing retrieval database objects...");

  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS vector`);
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`);

  await db.execute(sql`DROP INDEX IF EXISTS idx_knowledge_chunks_embedding_hnsw`);
  await db.execute(
    sql`CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding_hnsw
        ON knowledge_chunks
        USING hnsw (embedding vector_cosine_ops)`
  );

  await db.execute(
    sql`CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_text_trgm
        ON knowledge_chunks
        USING gin (text gin_trgm_ops)`
  );
  await db.execute(
    sql`CREATE INDEX IF NOT EXISTS idx_knowledge_articles_title_trgm
        ON knowledge_articles
        USING gin (title gin_trgm_ops)`
  );

  console.log("Prepared vector and lexical search indexes.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  prepareDb()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("Database preparation failed:", error);
      process.exit(1);
    });
}
