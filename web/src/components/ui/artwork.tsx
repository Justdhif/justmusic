"use client";

import { useState } from "react";
import { Disc, Music2, UserRound } from "lucide-react";

interface ArtworkProps {
  src?: string;
  alt: string;
  kind?: "track" | "artist" | "album";
  className?: string;
  iconClassName?: string;
}

export function Artwork({
  src,
  alt,
  kind = "track",
  className = "h-10 w-10 rounded-lg",
  iconClassName = "h-4 w-4",
}: ArtworkProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src && failedSrc !== src);

  const Icon = kind === "artist" ? UserRound : kind === "album" ? Disc : Music2;

  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-primary text-accent ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Icon className={iconClassName} aria-hidden="true" />
      )}
    </span>
  );
}
