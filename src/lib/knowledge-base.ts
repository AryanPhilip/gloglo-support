export interface KnowledgeArticleSeed {
  title: string;
  category: string;
  content: string;
}

export interface KnowledgeChunkSeed {
  articleTitle: string;
  articleCategory: string;
  chunkIndex: number;
  text: string;
}

export const KNOWLEDGE_ARTICLES: KnowledgeArticleSeed[] = [
  {
    title: "GloGlo Refund Policy",
    category: "policy",
    content: `GloGlo offers a full refund on any product that arrives damaged, expired, or defective. Customers must request a refund within 30 days of the delivery date. To be eligible: (1) The product must be within 30 days of delivery. (2) Expired products are automatically eligible; no further proof is needed. (3) For damaged packaging, a photo may be requested but is not required for first-time claims. Refunds are processed within 5-7 business days to the original payment method. GloGlo does not offer refunds for change-of-mind purchases, but customers can exchange unopened products for a different flavor within 14 days. Shipping costs are non-refundable unless the error was on GloGlo's side.`,
  },
  {
    title: "GloGlo Product Information",
    category: "product",
    content: `GloGlo Chews are glucose gummies specifically formulated for people with Type 1 diabetes to treat mild to moderate hypoglycemia. Each gummy contains exactly 4g of fast-acting glucose. Available flavors: Citrus Burst, Berry Mix, and Tropical. Pack sizes: 30ct and 60ct. Ingredients: glucose syrup, sugar, gelatin, citric acid, natural flavors, and colors from fruit and vegetable juice. GloGlo Chews are gluten-free, nut-free, and dairy-free. They are not a meal replacement and should not be used as regular candy. Store in a cool, dry place. Do not use if the package seal is broken or if the product is past its expiration date.`,
  },
  {
    title: "Shipping & Delivery",
    category: "shipping",
    content: `GloGlo ships within the continental United States. Standard shipping takes 5-7 business days and is free on orders over $25. Express shipping takes 2-3 business days and costs $8.99. All orders ship from Austin, Texas. Tracking information is emailed once the order ships, usually within 1-2 business days after purchase. If an order has not arrived within the estimated delivery window, support can investigate and replace a package confirmed lost in transit at no charge.`,
  },
  {
    title: "Medical Disclaimer",
    category: "medical",
    content: `GloGlo Chews are a food product, not a medication. They are designed to provide fast-acting glucose for people experiencing hypoglycemia. GloGlo does not provide medical advice. If you are experiencing a severe hypoglycemic episode, call emergency services immediately. GloGlo Chews should be used as part of a diabetes management plan supervised by your healthcare provider. If you experience any unexpected reactions after consuming GloGlo Chews, stop use immediately and consult your doctor. Do not adjust insulin or medication based on GloGlo product consumption without consulting your healthcare provider first.`,
  },
  {
    title: "How to Use GloGlo Chews",
    category: "usage",
    content: `When you feel symptoms of low blood sugar such as shakiness, sweating, dizziness, or confusion: (1) consume 3-4 GloGlo Chews for 12-16g of glucose, (2) wait 15 minutes, (3) recheck your blood sugar, (4) if you are still below your target range, consume another 3-4 chews, and (5) once blood sugar is stable, follow with a balanced snack or meal. Each chew delivers 4g of glucose, which aligns with the Rule of 15. Always carry GloGlo Chews with you and let friends or family know where they are stored.`,
  },
];

export function chunkKnowledgeText(
  text: string,
  maxApproxTokens: number = 220
): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length / 4 > maxApproxTokens && current) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

export function buildKnowledgeChunks(): KnowledgeChunkSeed[] {
  return KNOWLEDGE_ARTICLES.flatMap((article) =>
    chunkKnowledgeText(article.content).map((text, chunkIndex) => ({
      articleTitle: article.title,
      articleCategory: article.category,
      chunkIndex,
      text,
    }))
  );
}

export function formatDocumentForEmbedding(text: string, title?: string) {
  return title ? `Title: ${title}\nPassage: ${text}` : text;
}
