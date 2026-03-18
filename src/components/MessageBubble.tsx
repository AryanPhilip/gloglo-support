"use client";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
}

function renderMarkdown(text: string) {
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br />");
}

export default function MessageBubble({ role, content }: MessageBubbleProps) {
  if (!content.trim()) return null;

  const isUser = role === "user";

  return (
    <div className={`flex mb-5 ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] ${
          isUser
            ? "text-right"
            : ""
        }`}
      >
        <p className="text-[11px] text-zinc-600 mb-1.5 px-0.5">
          {isUser ? "You" : "Agent"}
        </p>
        <div
          className={`text-sm leading-relaxed ${
            isUser
              ? "text-zinc-300"
              : "text-zinc-400"
          }`}
          dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
        />
      </div>
    </div>
  );
}
