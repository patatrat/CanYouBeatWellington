"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyCodeProps {
  code: string;
  // What the code is, for screen readers, e.g. "widget code".
  label: string;
  // Sent with the Umami event.
  kind: "widget" | "link";
}

const CopyCode = ({ code, label, kind }: CopyCodeProps) => {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      // Optional so an ad-blocked tracker never stops the copy.
      window.umami?.track("copy_embed_code", { kind });
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2000);
  };

  const Icon = status === "copied" ? Check : Copy;
  return (
    <div className="space-y-2">
      <code className="block bg-amber-100 text-amber-900 px-3 py-2 rounded text-sm font-mono select-all break-words">
        {code}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy ${label}`}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium bg-amber-100 text-amber-900 hover:bg-amber-200 transition-colors"
      >
        <Icon className="w-3.5 h-3.5" aria-hidden />
        <span aria-live="polite">
          {status === "copied" ? "Copied!" : status === "failed" ? "Couldn't copy" : "Copy"}
        </span>
      </button>
    </div>
  );
};

export default CopyCode;
