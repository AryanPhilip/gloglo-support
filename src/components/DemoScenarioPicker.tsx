"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";

const SCENARIOS = [
  {
    id: "order-status",
    title: "Order Status",
    description: "Customer asks about their GloGlo Chews order #GL-1234.",
    initialMessage:
      "Hi, I ordered GloGlo Chews last week, order #GL-1234. Any update on when it'll arrive?",
    customerEmail: "sarah.chen@example.com",
    tag: "Tool Use",
  },
  {
    id: "refund-request",
    title: "Refund Request",
    description: "Customer received expired product and wants a refund.",
    initialMessage:
      "My GloGlo gummies arrived and the expiration date was two weeks ago. I want a full refund please.",
    customerEmail: "james.miller@example.com",
    tag: "RAG + Refund",
  },
  {
    id: "medical-escalation",
    title: "Medical Safety Escalation",
    description:
      "Type 1 diabetic customer reports adverse reaction. Support must escalate.",
    initialMessage:
      "I'm Type 1 diabetic and I think the gummies caused a blood sugar spike after I took them. I need help.",
    customerEmail: "priya.patel@example.com",
    tag: "Escalation",
  },
  {
    id: "refund-eligibility",
    title: "Ambiguous Refund Eligibility",
    description:
      "Customer asks about a change-of-mind refund and support must cite policy limits.",
    initialMessage:
      "I ordered the Berry Mix gummies last week, but I changed my mind after opening the box. Can I still get a refund or maybe exchange them?",
    customerEmail: "james.miller@example.com",
    tag: "Policy",
  },
  {
    id: "product-complaint",
    title: "Product Complaint",
    description:
      "Customer reports a strange smell and possible quality issue that needs manual review.",
    initialMessage:
      "I opened my latest bag of GloGlo gummies and they smell weird and were all clumped together. I threw away the outer box, so I don't have the lot number. Can someone investigate this?",
    customerEmail: "maria.lopez@example.com",
    tag: "Escalation",
  },
  {
    id: "ingredient-lookup",
    title: "Ingredient Lookup",
    description:
      "Keyword-heavy product question that benefits from hybrid retrieval.",
    initialMessage:
      "Quick check before I reorder: are GloGlo Chews gluten free, dairy free, and what exactly are the ingredients in the Citrus Burst gummies?",
    customerEmail: "sarah.chen@example.com",
    tag: "Hybrid RAG",
  },
];

export default function DemoScenarioPicker() {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startScenario(scenario: (typeof SCENARIOS)[number]) {
    setLoading(scenario.id);
    setError(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerEmail: scenario.customerEmail,
          initialMessage: scenario.initialMessage,
        }),
      });
      
      if (!res.ok) {
        throw new Error("Failed to create ticket");
      }
      
      const { ticketId } = await res.json();
      sessionStorage.setItem(
        `initial-message-${ticketId}`,
        scenario.initialMessage
      );
      router.push(`/chat/${ticketId}`);
    } catch (err) {
      console.error("Failed to start scenario:", err);
      setError(`Failed to start scenario: ${scenario.title}`);
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <div className="flex items-center gap-2 px-4 py-3 bg-red-950/30 border border-red-900/50 rounded-lg text-sm text-red-400">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}
      
      <div className="flex flex-col gap-2">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            onClick={() => startScenario(s)}
            disabled={loading !== null}
            className={`group relative text-left px-5 py-4 bg-[#141414] border border-zinc-800/60 rounded-xl hover:bg-[#1a1a1a] hover:border-zinc-700 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 ${
              loading === s.id ? "opacity-50" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-1.5">
                  <span className="text-[15px] font-medium text-zinc-200 group-hover:text-white transition-colors">
                    {loading === s.id ? "Starting..." : s.title}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-zinc-800/50 text-[10px] text-zinc-400 font-mono tracking-wide">
                    {s.tag}
                  </span>
                </div>
                <p className="text-sm text-zinc-500 leading-relaxed pr-8">
                  {s.description}
                </p>
              </div>
              <div className="mt-1 opacity-0 group-hover:opacity-100 transition-opacity text-zinc-400">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
