"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ImageStage } from "@/lib/games/types";

// What each picture shows, never what the game is. Each stage reserves its final shape so the page
// does not jump when the picture arrives (the cover is about 3:4, the screenshots about 16:9).
const STAGES: Record<ImageStage, { alt: string; shape: string; width: string }> = {
  cover: { alt: "A blurred version of the game's cover", shape: "aspect-[3/4]", width: "max-w-44" },
  "screenshot-crop": {
    alt: "A close-up of part of a game screenshot",
    shape: "aspect-video",
    width: "max-w-full",
  },
  "screenshot-full": {
    alt: "The complete game screenshot",
    shape: "aspect-video",
    width: "max-w-full",
  },
};

type ImageClueProps = {
  stage: ImageStage;
  // The signed link from the API, used as it is.
  url: string;
  // Called when the picture fails again after a retry, so the page can refetch fresh links.
  onGiveUp?: () => void;
};

export function ImageClue({ stage, url, onGiveUp }: ImageClueProps) {
  const { alt, shape, width } = STAGES[stage];
  // Counts retries, so a second failure can be told apart from the first.
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  function handleError() {
    setStatus("failed");
    if (attempt > 0) onGiveUp?.();
  }

  function retry() {
    // Showing the <img> again mounts a new one, which makes the browser request the picture again.
    setStatus("loading");
    setAttempt((current) => current + 1);
  }

  return (
    <div className={`relative w-full overflow-hidden rounded-lg ${shape} ${width}`}>
      {status === "loading" && <Skeleton className="absolute inset-0 rounded-lg" />}
      {status === "failed" ? (
        <div
          role="alert"
          className="flex h-full flex-col items-center justify-center gap-2 bg-muted p-3 text-center text-sm"
        >
          <p>The picture could not be loaded.</p>
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            Try again
          </Button>
        </div>
      ) : (
        // A plain <img>: the link is a signed same-origin path to an already processed picture, so
        // the Next.js image optimizer has nothing to add.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={alt}
          className="size-full object-cover"
          onLoad={() => setStatus("loaded")}
          onError={handleError}
        />
      )}
    </div>
  );
}
