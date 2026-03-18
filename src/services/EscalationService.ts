import { Context, Effect, Layer } from "effect";
import { ESCALATION_THRESHOLD, MAX_TURNS } from "@/lib/constants";

const MEDICAL_SAFETY_KEYWORDS = [
  "blood sugar",
  "glucose spike",
  "insulin",
  "allergic reaction",
  "anaphylaxis",
  "hospital",
  "emergency",
  "adverse reaction",
  "diabetic",
  "type 1",
  "type 2",
  "hypoglycemia",
  "hyperglycemia",
  "medical",
  "doctor",
  "health concern",
  "side effect",
];

export type EscalationReason =
  | "medical_safety"
  | "low_confidence"
  | "out_of_scope"
  | "max_turns_exceeded";

export interface EscalationDecision {
  shouldEscalate: boolean;
  reason?: EscalationReason;
}

export interface EscalationContext {
  intent: string;
  confidenceScore: number;
  turnCount: number;
  lastMessage: string;
}

export interface EscalationService {
  readonly evaluate: (
    ctx: EscalationContext
  ) => Effect.Effect<EscalationDecision, never>;
}

export const EscalationService = Context.GenericTag<EscalationService>(
  "app/EscalationService"
);

export const EscalationServiceLive = Layer.succeed(EscalationService, {
  evaluate: (ctx: EscalationContext) =>
    Effect.succeed(evaluateEscalation(ctx)),
});

function evaluateEscalation(ctx: EscalationContext): EscalationDecision {
  const lowerMessage = ctx.lastMessage.toLowerCase();

  // 1. Medical/safety keywords — always escalate
  const hasMedicalKeyword = MEDICAL_SAFETY_KEYWORDS.some((kw) =>
    lowerMessage.includes(kw)
  );
  if (hasMedicalKeyword) {
    return { shouldEscalate: true, reason: "medical_safety" };
  }

  // 2. Low confidence
  if (ctx.confidenceScore > 0 && ctx.confidenceScore < ESCALATION_THRESHOLD) {
    return { shouldEscalate: true, reason: "low_confidence" };
  }

  // 3. Out of scope intent
  if (ctx.intent === "UNKNOWN") {
    return { shouldEscalate: true, reason: "out_of_scope" };
  }

  // 4. Too many turns without resolution
  if (ctx.turnCount > MAX_TURNS) {
    return { shouldEscalate: true, reason: "max_turns_exceeded" };
  }

  return { shouldEscalate: false };
}
