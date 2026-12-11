"use client";

import { CheckIcon, ShareIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const CONFIRMATION_MS = 2500;

type ShareButtonProps = {
  // The result to share, from buildShareText.
  text: string;
};

// Copies the result to the clipboard and says so. Where the browser refuses (an insecure page, a
// denied permission), the text is shown selected so it can be copied by hand.
export function ShareButton({ text }: ShareButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const manual = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (status === "manual") manual.current?.select();
  }, [status]);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      timer.current = setTimeout(() => setStatus("idle"), CONFIRMATION_MS);
    } catch {
      setStatus("manual");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" onClick={copy} className="self-start">
        {status === "copied" ? <CheckIcon aria-hidden="true" /> : <ShareIcon aria-hidden="true" />}
        Share result
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {status === "copied" && "Copied to the clipboard."}
        {status === "manual" && "Copying did not work. Copy the text below instead."}
      </p>
      {status === "manual" && (
        <Textarea ref={manual} readOnly value={text} rows={4} aria-label="Result to copy" />
      )}
    </div>
  );
}
