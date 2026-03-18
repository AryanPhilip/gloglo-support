"use client";

interface EscalationBannerProps {
  reason?: string | null;
}

export default function EscalationBanner({ reason }: EscalationBannerProps) {
  return (
    <div className="border-t border-red-900/30 bg-red-950/20">
      <div className="max-w-2xl mx-auto px-6 py-3">
        <p className="text-sm text-red-400">
          Escalated to support team
          {reason && (
            <span className="text-red-400/60"> &mdash; {reason}</span>
          )}
        </p>
      </div>
    </div>
  );
}
