"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ShareButtonProps {
  message: string;
  url: string;
  // Tooltip saying what's being shared.
  title: string;
  // Sent with the Umami event, e.g. which page it was shared from.
  eventData: Record<string, string>;
  // On a dark background (Wrapped, dark special dates): solid yellow, since
  // the outline style is see-through with dark text.
  onDark?: boolean;
}

// Phones and tablets get their own share menu (WhatsApp, Messages and so on).
// Computers get a copy, since their share menus are patchy and little used.
const hasShareMenu = () =>
  typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

const ShareButton = ({ message, url, title, eventData, onDark = false }: ShareButtonProps) => {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  // Umami "share" event, sent only once a share goes through. Optional so an
  // ad-blocked tracker never stops sharing.
  const track = (method: "share_menu" | "copy_message") =>
    window.umami?.track("share", { ...eventData, method });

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
      className={`rounded-full gap-2 px-4 ${
        onDark
          ? "border-yellow-300 bg-yellow-300 hover:border-yellow-200 hover:bg-yellow-200"
          : "hover:bg-amber-50 hover:border-amber-300"
      }`}
      title={title}
    >
      <Icon className={`h-5 w-5 ${onDark ? "text-gray-900" : "text-amber-600"}`} aria-hidden />
      <span className={`text-sm font-semibold ${onDark ? "text-gray-900" : "text-gray-700"}`} aria-live="polite">
        {status === "copied" ? "Copied!" : status === "failed" ? "Couldn't copy" : "Share"}
      </span>
    </Button>
  );
};

export default ShareButton;
