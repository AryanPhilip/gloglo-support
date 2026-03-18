import Link from "next/link";
import { readFile } from "fs/promises";
import { join } from "path";
import { ArrowLeft } from "lucide-react";

export default async function DesignPage() {
  const raw = await readFile(join(process.cwd(), "DESIGN.md"), "utf-8");
  const sections = parseMarkdown(raw);

  return (
    <main className="min-h-screen">
      <div className="max-w-3xl mx-auto px-6 pt-16 pb-24">
        <div className="flex items-center justify-between mb-16">
          <Link 
            href="/" 
            aria-label="Go back to home"
            className="flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 rounded-md p-1 -ml-1"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>
          <span className="text-xs text-zinc-500 font-mono bg-zinc-900/50 px-2 py-1 rounded">DESIGN.md</span>
        </div>

        <article className="space-y-12">
          {sections.map((section, i) => (
            <div key={i}>
              {section.heading && (
                <h2 className="text-lg font-semibold tracking-tight text-zinc-100 mb-6 pb-3 border-b border-zinc-800/80">
                  {section.heading}
                </h2>
              )}
              <div className="space-y-4">
                {section.lines.map((line, j) => {
                  if (line.startsWith("```")) return null;
                  if (line.startsWith("| ")) {
                    return (
                      <div key={j} className="text-[13px] text-zinc-400 font-mono whitespace-pre overflow-x-auto bg-[#141414] p-4 rounded-xl border border-zinc-800/60">
                        {line}
                      </div>
                    );
                  }
                  if (/^[-\d]/.test(line.trimStart())) {
                    return (
                      <p
                        key={j}
                        className="text-[15px] text-zinc-400 leading-relaxed pl-5 relative before:content-['•'] before:absolute before:left-1 before:text-zinc-600"
                        dangerouslySetInnerHTML={{ __html: inlineMarkdown(line.replace(/^[-\d]\.?\s*/, '')) }}
                      />
                    );
                  }
                  if (line.startsWith("###")) {
                    return (
                      <h3 key={j} className="text-base font-medium text-zinc-200 mt-8 mb-3">
                        {line.replace(/^###\s*/, "")}
                      </h3>
                    );
                  }
                  if (line.trim() === "" || line.startsWith("---")) return null;
                  return (
                    <p
                      key={j}
                      className="text-[15px] text-zinc-400 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: inlineMarkdown(line) }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </article>
      </div>
    </main>
  );
}

function inlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong class="text-zinc-200 font-medium">$1</strong>')
    .replace(/`(.+?)`/g, '<code class="text-zinc-300 text-[13px] font-mono bg-zinc-800/60 px-1.5 py-0.5 rounded-md border border-zinc-700/50">$1</code>');
}

interface Section {
  heading: string | null;
  lines: string[];
}

function parseMarkdown(raw: string): Section[] {
  const lines = raw.split("\n");
  const sections: Section[] = [];
  let current: Section = { heading: null, lines: [] };

  for (const line of lines) {
    if (line.startsWith("## ") && !line.startsWith("###")) {
      if (current.heading || current.lines.length > 0) sections.push(current);
      current = { heading: line.replace(/^##\s*/, ""), lines: [] };
    } else if (line.startsWith("# ") && !line.startsWith("##")) {
      if (current.heading || current.lines.length > 0) sections.push(current);
      current = { heading: null, lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.heading || current.lines.length > 0) sections.push(current);
  return sections;
}
