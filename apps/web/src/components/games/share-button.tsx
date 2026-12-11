"use client";

import { ShareIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ShareButtonProps = {
  // The result to share, from buildShareText.
  text: string;
};

// Copies the result to the clipboard and says "Copied" in a label above the button. The label is a
// CSS animation (see `copied` in globals.css) that removes itself when it ends, so nothing needs a
// timer. Where the browser refuses (an insecure page, a denied permission), the text is shown
// selected so it can be copied by hand.
export function ShareButton({ text }: ShareButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  // Copying again replaces the label, which restarts its animation.
  const [copies, setCopies] = useState(0);
  const manual = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (status === "manual") manual.current?.select();
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      setCopies((count) => count + 1);
    } catch {
      setStatus("manual");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative self-start">
        <Button type="button" onClick={copy}>
          <ShareIcon aria-hidden="true" />
          Share result
        </Button>
        {status === "copied" && (
          <span
            key={copies}
            data-slot="copied-label"
            aria-hidden="true"
            onAnimationEnd={() => setStatus("idle")}
            className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 animate-copied rounded-md bg-foreground px-3 py-1.5 text-xs text-background"
          >
            Copied
          </span>
        )}
      </div>
      {/* The label is invisible to screen readers, so this says the same thing to them. */}
      <p
        role="status"
        className={cn(status === "manual" ? "text-sm text-muted-foreground" : "sr-only")}
      >
        {status === "copied" && "Copied"}
        {status === "manual" && "Copying did not work. Copy the text below instead."}
      </p>
      {status === "manual" && (
        <Textarea ref={manual} readOnly value={text} rows={4} aria-label="Result to copy" />
      )}
    </div>
  );
}
