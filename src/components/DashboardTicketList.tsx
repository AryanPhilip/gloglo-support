"use client";

import { useState } from "react";
import useSWR from "swr";
import type { Ticket } from "@/db/schema";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";

function timeAgo(date: string | Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error("Failed to fetch");
  return res.json();
});

export default function DashboardTicketList() {
  const { data, error, isLoading, mutate } = useSWR<{ tickets: Ticket[] }>(
    "/api/tickets?status=ESCALATED",
    fetcher,
    { refreshInterval: 5000, revalidateOnFocus: true }
  );
  const [resolving, setResolving] = useState<string | null>(null);

  async function resolveTicket(ticketId: string) {
    setResolving(ticketId);
    try {
      const res = await fetch("/api/admin/escalate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId }),
      });
      if (!res.ok) throw new Error("Failed to resolve");
      await mutate();
    } catch (err) {
      console.error(err);
      alert("Failed to resolve ticket. Please try again.");
    } finally {
      setResolving(null);
    }
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center border border-red-900/30 bg-red-950/10 rounded-xl">
        <AlertCircle className="w-8 h-8 text-red-500/50 mb-3" />
        <p className="text-sm text-red-400">Failed to load tickets</p>
        <button 
          onClick={() => mutate()} 
          className="mt-4 text-xs text-red-400 hover:text-red-300 underline underline-offset-2"
        >
          Try again
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 border border-zinc-800/40 bg-[#141414]/50 rounded-xl">
        <div className="flex gap-1.5 mb-4">
          <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-pulse" />
          <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-pulse [animation-delay:200ms]" />
          <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-pulse [animation-delay:400ms]" />
        </div>
        <p className="text-sm text-zinc-500">Loading queue...</p>
      </div>
    );
  }

  const tickets = data?.tickets ?? [];

  if (tickets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 border border-zinc-800/40 bg-[#141414]/30 rounded-xl">
        <CheckCircle2 className="w-10 h-10 text-zinc-700 mb-4" />
        <p className="text-sm font-medium text-zinc-400 mb-1">Inbox Zero</p>
        <p className="text-xs text-zinc-600">No escalated tickets require attention.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {tickets.map((t) => (
        <div
          key={t.id}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 bg-[#141414] border border-zinc-800/60 rounded-xl hover:border-zinc-700 transition-colors"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 mb-2">
              <span className="font-mono text-xs text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded">
                #{t.id.slice(0, 8)}
              </span>
              <span className="text-sm font-medium text-zinc-300 truncate">
                {t.customerEmail}
              </span>
            </div>
            <p className="text-sm text-zinc-500 truncate flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500/80 shrink-0" />
              {t.escalationReason
                ? t.escalationReason.replace(/_/g, " ")
                : "No reason specified"}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-6 shrink-0">
            <div className="flex items-center gap-1.5 text-xs text-zinc-500 bg-zinc-900/50 px-2.5 py-1 rounded-md">
              <Clock className="w-3.5 h-3.5" />
              <span className="tabular-nums">{t.updatedAt ? timeAgo(t.updatedAt) : ""}</span>
            </div>
            <button
              onClick={() => resolveTicket(t.id)}
              disabled={resolving === t.id}
              className="text-xs font-medium text-zinc-900 bg-zinc-200 hover:bg-white px-4 py-1.5 rounded-md transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141414]"
            >
              {resolving === t.id ? "Resolving..." : "Resolve"}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
