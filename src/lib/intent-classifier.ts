import type { Ticket } from "@/db/schema";

type IntentCategory = NonNullable<Ticket["intentCategory"]>;

export interface IntentClassification {
  intentCategory: IntentCategory;
  confidenceScore: number;
}

const ORDER_STATUS_KEYWORDS = [
  "order",
  "tracking",
  "shipment",
  "shipping",
  "deliver",
  "delivery",
  "arrive",
  "where is",
];

const REFUND_KEYWORDS = [
  "refund",
  "return",
  "exchange",
  "expired",
  "charged",
  "cancel",
  "wrong item",
  "damaged",
];

const PRODUCT_COMPLAINT_KEYWORDS = [
  "complaint",
  "melted",
  "broken seal",
  "seal was broken",
  "weird smell",
  "smell",
  "taste off",
  "clumped",
  "defective",
  "bad batch",
  "quality issue",
];

const GENERAL_INQUIRY_KEYWORDS = [
  "ingredient",
  "gluten",
  "dairy",
  "allergen",
  "flavor",
  "how do i use",
  "how to use",
  "what is",
];

function includesAny(text: string, keywords: string[]) {
  return keywords.some((keyword) => text.includes(keyword));
}

export function classifySupportIntent(message: string): IntentClassification {
  const normalized = message.toLowerCase();

  if (includesAny(normalized, ORDER_STATUS_KEYWORDS)) {
    return { intentCategory: "ORDER_STATUS", confidenceScore: 0.94 };
  }

  if (includesAny(normalized, REFUND_KEYWORDS)) {
    return { intentCategory: "REFUND_REQUEST", confidenceScore: 0.9 };
  }

  if (includesAny(normalized, PRODUCT_COMPLAINT_KEYWORDS)) {
    return { intentCategory: "PRODUCT_COMPLAINT", confidenceScore: 0.86 };
  }

  if (includesAny(normalized, GENERAL_INQUIRY_KEYWORDS)) {
    return { intentCategory: "GENERAL_INQUIRY", confidenceScore: 0.82 };
  }

  return { intentCategory: "UNKNOWN", confidenceScore: 0.35 };
}
