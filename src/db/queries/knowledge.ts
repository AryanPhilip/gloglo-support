import { sql } from "drizzle-orm";
import { db } from "..";
import { knowledgeArticles, knowledgeChunks } from "../schema";

export interface DenseRetrievedChunk {
  chunkId: string;
  articleId: string;
  chunkIndex: number;
  text: string;
  articleTitle: string;
  articleCategory: string;
  denseScore: number;
}

export interface LexicalRetrievedChunk {
  chunkId: string;
  articleId: string;
  chunkIndex: number;
  text: string;
  articleTitle: string;
  articleCategory: string;
  lexicalScore: number;
  textRank: number;
  trigramScore: number;
}

export interface RetrievedChunk {
  chunkId: string;
  articleId: string;
  chunkIndex: number;
  text: string;
  articleTitle: string;
  articleCategory: string;
  denseScore?: number;
  lexicalScore?: number;
  fusionScore: number;
  rerankScore?: number;
  finalScore: number;
  retrievalMethod: "dense" | "lexical" | "hybrid" | "hybrid-rerank";
}

export async function retrieveDenseChunks(
  queryEmbedding: number[],
  topK: number
): Promise<DenseRetrievedChunk[]> {
  const embeddingStr = `[${queryEmbedding.join(",")}]`;

  return db
    .select({
      chunkId: knowledgeChunks.id,
      articleId: knowledgeChunks.articleId,
      chunkIndex: knowledgeChunks.chunkIndex,
      text: knowledgeChunks.text,
      articleTitle: knowledgeArticles.title,
      articleCategory: knowledgeArticles.category,
      denseScore: sql<number>`1 - (${knowledgeChunks.embedding} <=> ${embeddingStr}::vector)`,
    })
    .from(knowledgeChunks)
    .innerJoin(
      knowledgeArticles,
      sql`${knowledgeChunks.articleId} = ${knowledgeArticles.id}`
    )
    .orderBy(sql`${knowledgeChunks.embedding} <=> ${embeddingStr}::vector`)
    .limit(topK);
}

export async function retrieveLexicalChunks(
  query: string,
  topK: number
): Promise<LexicalRetrievedChunk[]> {
  const textVector = sql`to_tsvector('english', ${knowledgeArticles.title} || ' ' || ${knowledgeChunks.text})`;
  const textQuery = sql`websearch_to_tsquery('english', ${query})`;
  const trigramTitle = sql<number>`similarity(${knowledgeArticles.title}, ${query})`;
  const trigramText = sql<number>`similarity(${knowledgeChunks.text}, ${query})`;
  const textRank = sql<number>`ts_rank_cd(${textVector}, ${textQuery})`;
  const lexicalScore =
    sql<number>`(${textRank} * 0.8) + (GREATEST(${trigramTitle}, ${trigramText}) * 0.2)`;

  return db
    .select({
      chunkId: knowledgeChunks.id,
      articleId: knowledgeChunks.articleId,
      chunkIndex: knowledgeChunks.chunkIndex,
      text: knowledgeChunks.text,
      articleTitle: knowledgeArticles.title,
      articleCategory: knowledgeArticles.category,
      lexicalScore,
      textRank,
      trigramScore: sql<number>`GREATEST(${trigramTitle}, ${trigramText})`,
    })
    .from(knowledgeChunks)
    .innerJoin(
      knowledgeArticles,
      sql`${knowledgeChunks.articleId} = ${knowledgeArticles.id}`
    )
    .where(
      sql`${textVector} @@ ${textQuery}
          OR ${trigramTitle} > 0.08
          OR ${trigramText} > 0.08`
    )
    .orderBy(sql`${lexicalScore} DESC`)
    .limit(topK);
}
