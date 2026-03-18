import DashboardTicketList from "@/components/DashboardTicketList";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function DashboardPage() {
  return (
    <main className="min-h-screen flex flex-col">
      <div className="flex-1 max-w-3xl w-full mx-auto px-6 pt-16 pb-16">
        <div className="flex items-center justify-between mb-10">
          <div className="flex items-center gap-4">
            <Link 
              href="/" 
              aria-label="Go back to home"
              className="text-zinc-500 hover:text-zinc-200 transition-colors p-1.5 -ml-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-100">Agent Dashboard</h1>
              <p className="text-sm text-zinc-400 mt-0.5">Escalated tickets requiring human review</p>
            </div>
          </div>
        </div>

        <DashboardTicketList />
      </div>
    </main>
  );
}
