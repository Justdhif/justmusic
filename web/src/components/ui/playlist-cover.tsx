"use client";

import { ImagePlus } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";

interface PlaylistCoverProps {
  coverUrl?: string | null;
  artworkUrls?: Array<string | null>;
  name: string;
  className?: string;
  edgeToEdge?: boolean;
}

export function PlaylistCover({
  coverUrl,
  artworkUrls = [],
  name,
  className = "h-16 w-16",
  edgeToEdge = false,
}: PlaylistCoverProps) {
  const artworks = artworkUrls.filter((url): url is string => Boolean(url)).slice(0, 4);
  const shapeClass = edgeToEdge ? "rounded-l-xl rounded-r-none" : "rounded-xl";

  if (coverUrl) {
    return (
      <Artwork
        src={coverUrl}
        alt={`${name} thumbnail`}
        kind="album"
        className={`${shapeClass} ${className}`}
      />
    );
  }

  if (artworks.length === 0) {
    return (
      <span
        role="img"
        aria-label={`${name} thumbnail`}
        className={`flex shrink-0 items-center justify-center ${shapeClass} bg-primary text-accent ${className}`}
      >
        <ImagePlus className="h-6 w-6" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      role="img"
      aria-label={`${name} thumbnail made from ${artworks.length} song cover${artworks.length === 1 ? "" : "s"}`}
      className={`grid shrink-0 overflow-hidden ${shapeClass} bg-primary ${
        artworks.length === 1 ? "grid-cols-1" : "grid-cols-2"
      } ${className}`}
    >
      {artworks.map((src, index) => (
        <Artwork
          key={`${src}-${index}`}
          src={src}
          alt=""
          className="h-full w-full min-h-0 min-w-0 rounded-none"
        />
      ))}
    </span>
  );
}
