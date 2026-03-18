import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { desc, eq } from "drizzle-orm";
import * as schema from "../db/schema";
import { KNOWLEDGE_ARTICLES, chunkKnowledgeText } from "../lib/knowledge-base";
import { embedDocumentsWithSidecar } from "../lib/retrieval-sidecar";

export async function seedKnowledge() {
  const sql = postgres(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  try {
  await db.delete(schema.knowledgeChunks);
  await db.delete(schema.knowledgeArticles);

  for (const article of KNOWLEDGE_ARTICLES) {
    const [inserted] = await db
      .insert(schema.knowledgeArticles)
      .values({
        title: article.title,
        content: article.content,
        category: article.category,
      })
      .returning();

    const chunks = chunkKnowledgeText(article.content);
    const embeddings = await embedDocumentsWithSidecar(
      chunks.map((text) => ({
        text,
        title: article.title,
      }))
    );

    for (let index = 0; index < chunks.length; index++) {
      await db.insert(schema.knowledgeChunks).values({
        articleId: inserted.id,
        chunkIndex: index,
        text: chunks[index],
        embedding: embeddings[index],
      });
    }

    console.log(`  Embedded "${article.title}" (${chunks.length} chunks)`);
  }

  const latestArticle = await db.query.knowledgeArticles.findFirst({
    orderBy: [desc(schema.knowledgeArticles.createdAt)],
  });

  if (latestArticle) {
    const chunkCount = await db.query.knowledgeChunks.findMany({
      where: eq(schema.knowledgeChunks.articleId, latestArticle.id),
    });
    console.log(
      `  Latest article "${latestArticle.title}" stored with ${chunkCount.length} chunks`
    );
  }

  console.log(`Seeded ${KNOWLEDGE_ARTICLES.length} knowledge articles.`);
  } finally {
    await sql.end();
  }
}
