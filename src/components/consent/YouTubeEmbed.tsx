"use client";

import { Loader2 } from "lucide-react";
import ConsentGate from "./ConsentGate";
import { youtubeEmbedUrl } from "@/lib/youtube-embed";

/** Privacy-enhanced YouTube player that only loads after cookie consent (or a click on the placeholder). */
export default function YouTubeEmbed({ videoId, title, lazy }: { videoId: string; title: string; lazy?: boolean }) {
  return (
    <ConsentGate title={title}>
      {({ autoplay }) => (
        <div className="relative aspect-video w-full overflow-hidden rounded-[1.5rem] bg-ink-soft">
          {/* Sits behind the player, which covers it as soon as it draws. Waiting for onLoad would hide a
              video that's ready to play: YouTube can take 10 s or more to finish loading. */}
          <Loader2 className="absolute inset-0 m-auto size-9 text-white/70 motion-safe:animate-spin" aria-hidden />
          <iframe
            key={videoId}
            src={youtubeEmbedUrl(videoId, autoplay)}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            loading={lazy ? "lazy" : undefined}
            className="absolute inset-0 size-full"
          />
        </div>
      )}
    </ConsentGate>
  );
}
