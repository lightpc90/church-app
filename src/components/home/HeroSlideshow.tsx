"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const REDUCE = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(REDUCE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false
  );
}

/**
 * Slow cross-fading background slideshow with a gentle zoom on the active slide.
 * Only the first photo loads with the page; the others are added a few seconds after it has
 * loaded, so they don't compete with the first screen on slow connections.
 */
export default function HeroSlideshow({
  slides,
  interval = 7000,
}: {
  slides: { src: StaticImageData | string; position?: string }[];
  interval?: number;
}) {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const [rest, setRest] = useState(false);

  useEffect(() => {
    if (reduce || slides.length < 2) return;
    let timer: ReturnType<typeof setTimeout>;
    const later = () => (timer = setTimeout(() => setRest(true), 2500));
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", later);
    };
  }, [reduce, slides.length]);

  useEffect(() => {
    if (!rest) return;
    const id = setInterval(() => setActive((i) => (i + 1) % slides.length), interval);
    return () => clearInterval(id);
  }, [rest, slides.length, interval]);

  return (
    <div className="absolute inset-0 -z-20" aria-hidden>
      {slides.map((slide, i) =>
        i > 0 && !rest ? null : (
        <div
          key={i}
          className={cn(
            "absolute inset-0 transition-opacity duration-[2000ms] ease-in-out",
            i === active ? "opacity-100" : "opacity-0"
          )}
        >
          <Image
            src={slide.src}
            alt=""
            fill
            priority={i === 0}
            sizes="100vw"
            className={cn("object-cover", i === active && !reduce && "animate-ken-burns")}
            style={{ objectPosition: slide.position ?? "center" }}
          />
        </div>
        )
      )}
      {/* slide indicators */}
      <div className="absolute right-5 bottom-8 z-10 hidden gap-2 sm:right-8 sm:flex">
        {slides.map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1 rounded-full bg-white/40 transition-all duration-500",
              i === active ? "w-8 bg-white" : "w-3"
            )}
          />
        ))}
      </div>
    </div>
  );
}
