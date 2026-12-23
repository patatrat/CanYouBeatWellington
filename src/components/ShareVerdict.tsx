"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ShareVerdictProps {
  message: string;
  url: string;
  verdict: "good" | "bad";
}

// Phones and tablets get their own share menu (WhatsApp, Messages and so on).
// Computers get a copy, since their share menus are patchy and little used.
const hasShareMenu = () =>
  typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

const ShareVerdict = ({ message, url, verdict }: ShareVerdictProps) => {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  // Umami "share" event, sent only once a share goes through. Optional so an
  // ad-blocked tracker never stops sharing.
  const track = (method: "share_menu" | "copy_message") =>
    window.umami?.track("share", { method, verdict, page: "home" });

  const handleShare = async () => {
    if (hasShareMenu()) {
      try {
        await navigator.share({ text: message, url });
        track("share_menu");
        return;
      } catch (error) {
        // Closing the menu without sharing isn't a failure.
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${message} ${url}`);
      track("copy_message");
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2000);
  };

  const Icon = status === "copied" ? Check : Share2;
  return (
    <Button
      variant="outline"
      onClick={handleShare}
      className="rounded-full gap-2 px-4 hover:bg-amber-50 hover:border-amber-300"
      title="Share today's verdict"
    >
      <Icon className="h-5 w-5 text-amber-600" aria-hidden />
      <span className="text-sm font-semibold text-gray-700" aria-live="polite">
        {status === "copied" ? "Copied!" : status === "failed" ? "Couldn't copy" : "Share"}
      </span>
    </Button>
  );
};

export default ShareVerdict;
