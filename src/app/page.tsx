import DemoScenarioPicker from "@/components/DemoScenarioPicker";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, LayoutDashboard, FileText } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col">
      <div className="flex-1 max-w-3xl w-full mx-auto px-6 pt-24 pb-16">
        <header className="mb-16 flex flex-col items-start">
          <div className="mb-8 p-1.5 bg-zinc-900 rounded-2xl border border-zinc-800/80 shadow-sm">
            <Image 
              src="/gloglo-logo.png" 
              alt="GloGlo Logo" 
              width={56} 
              height={56} 
              className="rounded-xl" 
              priority
            />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-100 mb-3">
            Support Portal
          </h1>
          <p className="text-[15px] text-zinc-400 leading-relaxed max-w-lg">
            Customer support portal with hybrid retrieval, tool calling,
            and automatic safety escalation. Select a scenario below to begin.
          </p>
        </header>

        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-medium text-zinc-300">Test Scenarios</h2>
            <span className="text-xs text-zinc-500 font-mono">6 available</span>
          </div>
          <DemoScenarioPicker />
        </div>
      </div>

      <footer className="border-t border-zinc-800/50 bg-[#0a0a0a]">
        <div className="max-w-3xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link 
              href="/dashboard" 
              className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 rounded-md"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Agent Dashboard</span>
            </Link>
            <Link 
              href="/design" 
              className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 rounded-md"
            >
              <FileText className="w-4 h-4" />
              <span>Design Doc</span>
            </Link>
          </div>
          <p className="text-xs text-zinc-600 font-mono">
            Next.js • Effect • pgvector • AI SDK
          </p>
        </div>
      </footer>
    </main>
  );
}
