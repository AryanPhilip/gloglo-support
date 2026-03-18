"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface TicketHeaderProps {
  ticketId: string;
  status: string;
  intent?: string | null;
}

export default function TicketHeader({ ticketId, status, intent }: TicketHeaderProps) {
  const statusColor: Record<string, string> = {
    OPEN: "text-zinc-400 bg-zinc-900 border-zinc-800",
    ESCALATED: "text-red-400 bg-red-950/30 border-red-900/50",
    RESOLVED: "text-emerald-400 bg-emerald-950/30 border-emerald-900/50",
  };

  return (
    <header className="border-b border-zinc-800/50 bg-[#0d0d0d]/80 backdrop-blur-md sticky top-0 z-10">
      <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            aria-label="Go back to scenarios"
            className="text-zinc-500 hover:text-zinc-200 transition-colors p-1 -ml-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-zinc-300">Support Chat</span>
            <span className="text-[10px] text-zinc-500 font-mono">#{ticketId.slice(0, 8)}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {intent && (
            <span className="text-[11px] font-medium text-zinc-500 hidden sm:inline-block">
              {intent}
            </span>
          )}
          <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${statusColor[status] ?? statusColor.OPEN}`}>
            {status}
          </span>
        </div>
      </div>
    </header>
  );
}
