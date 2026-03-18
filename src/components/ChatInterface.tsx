"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";
import TicketHeader from "./TicketHeader";
import EscalationBanner from "./EscalationBanner";

interface ChatInterfaceProps {
  ticketId: string;
}

interface TicketData {
  status: string;
  intentCategory?: string | null;
  escalationReason?: string | null;
}

function getTextFromParts(parts: Array<{ type: string; text?: string }>): string {
  return parts
    .filter((p) => p.type === "text" && p.text)
    .map((p) => p.text!)
    .join("");
}

export default function ChatInterface({ ticketId }: ChatInterfaceProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState("");
  const [ticket, setTicket] = useState<TicketData>({
    status: "OPEN",
  });

  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: { ticketId },
    }),
    onFinish: () => {
      refreshTicket();
    },
  });

  const isLoading = status === "submitted" || status === "streaming";

  async function refreshTicket() {
    try {
      const res = await fetch(`/api/tickets/${ticketId}`);
      const data = await res.json();
      if (data.ticket) {
        setTicket(data.ticket);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    const stored = sessionStorage.getItem(`initial-message-${ticketId}`);
    if (stored && messages.length === 0) {
      sessionStorage.removeItem(`initial-message-${ticketId}`);
      sendMessage({ text: stored });
    }
  }, [ticketId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const isEscalated = ticket.status === "ESCALATED";
  const isResolved = ticket.status === "RESOLVED";
  const inputDisabled = isLoading || isEscalated || isResolved;

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!inputValue.trim() || inputDisabled) return;
    sendMessage({ text: inputValue });
    setInputValue("");
  }

  return (
    <div className="flex flex-col h-[100dvh] bg-[#0d0d0d]">
      <TicketHeader
        ticketId={ticketId}
        status={ticket.status}
        intent={ticket.intentCategory}
      />

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-6 py-6">
          {messages.map((m) => (
            <MessageBubble
              key={m.id}
              role={m.role as "user" | "assistant"}
              content={getTextFromParts(m.parts as Array<{ type: string; text?: string }>)}
            />
          ))}
          {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
            <div className="flex justify-start mb-4">
              <div className="px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-pulse" />
                  <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-pulse [animation-delay:200ms]" />
                  <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-pulse [animation-delay:400ms]" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {isEscalated && (
        <EscalationBanner reason={ticket.escalationReason} />
      )}

      <div className="border-t border-zinc-800/50">
        <form
          id="chat-form"
          onSubmit={handleSend}
          className="max-w-2xl mx-auto px-6 py-4"
        >
          <div className="flex gap-3">
            <input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={inputDisabled}
              placeholder={
                isEscalated
                  ? "Escalated to support team"
                  : isResolved
                    ? "Ticket resolved"
                    : "Type your message..."
              }
              className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none disabled:opacity-30"
            />
            <button
              type="submit"
              disabled={inputDisabled || !inputValue.trim()}
              className="text-sm text-zinc-500 hover:text-zinc-200 transition-colors disabled:opacity-20 disabled:cursor-not-allowed"
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
