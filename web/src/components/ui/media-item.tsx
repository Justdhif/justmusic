"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Artwork } from "@/components/ui/artwork";
import { PlaylistCover } from "@/components/ui/playlist-cover";

type MarqueeStyle = CSSProperties & {
  "--media-item-marquee-distance": string;
  "--media-item-marquee-duration": string;
};

function MarqueeText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [distance, setDistance] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    const content = textRef.current;
    if (!container || !content) return;

    const measureOverflow = () => {
      const nextDistance = Math.max(
        0,
        content.scrollWidth - container.clientWidth,
      );
      setDistance((currentDistance) =>
        currentDistance === nextDistance ? currentDistance : nextDistance,
      );
    };

    measureOverflow();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(measureOverflow);
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, [text]);

  const style: MarqueeStyle = {
    "--media-item-marquee-distance": `-${distance}px`,
    "--media-item-marquee-duration": `${Math.max(3, distance / 40)}s`,
  };

  return (
    <span
      ref={containerRef}
      className={`media-item-marquee ${className}`}
      data-overflow={distance > 0}
      style={style}
    >
      <span className="media-item-marquee__static" aria-hidden="true">
        {text}
      </span>
      <span
        ref={textRef}
        className="media-item-marquee__full"
        aria-hidden="true"
      >
        {text}
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}

interface MediaItemProps {
  mode: "list" | "card";
  type: "track" | "playlist";
  title: string;
  subtitle: ReactNode;
  artworkUrl?: string | null;
  artworkUrls?: Array<string | null>;
  href?: string;
  className?: string;
  trailingContent?: ReactNode;
  secondaryAction?: ReactNode;
  onPlay?: () => void;
  playDisabled?: boolean;
  playLabel?: string;
}

function MediaArtwork({
  type,
  title,
  artworkUrl,
  artworkUrls,
  className,
  edgeToEdge = false,
}: Pick<
  MediaItemProps,
  "type" | "title" | "artworkUrl" | "artworkUrls"
> & { className: string; edgeToEdge?: boolean }) {
  if (type === "playlist") {
    return (
      <PlaylistCover
        name={title}
        coverUrl={artworkUrl}
        artworkUrls={artworkUrls}
        className={className}
        edgeToEdge={edgeToEdge}
      />
    );
  }

  return (
    <Artwork
      src={artworkUrl ?? undefined}
      alt={title}
      className={className}
    />
  );
}

export function MediaItem({
  mode,
  type,
  title,
  subtitle,
  artworkUrl,
  artworkUrls,
  href,
  className = "",
  trailingContent,
  secondaryAction,
  onPlay,
  playDisabled = false,
  playLabel = `Play ${title}`,
}: MediaItemProps) {
  if (mode === "card") {
    const content = (
      <>
        <MediaArtwork
          type={type}
          title={title}
          artworkUrl={artworkUrl}
          artworkUrls={artworkUrls}
          className="aspect-square w-full rounded-xl transition-[filter] group-hover:brightness-105"
        />
        <MarqueeText
          text={title}
          className="mt-2 text-sm font-medium text-foreground"
        />
        <span className="block truncate text-left text-xs text-muted">
          {subtitle}
        </span>
      </>
    );

    return (
      <div className={`group min-w-0 ${className}`}>
        {href ? (
          <Link
            href={href}
            className="block rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            {content}
          </Link>
        ) : (
          <div className="text-left">{content}</div>
        )}
      </div>
    );
  }

  const content = (
    <>
      <MediaArtwork
        type={type}
        title={title}
        artworkUrl={artworkUrl}
        artworkUrls={artworkUrls}
        className="h-16 w-16 shrink-0"
        edgeToEdge
      />
      <span className="min-w-0 flex-1 px-4 py-3">
        <MarqueeText
          text={title}
          className="text-sm font-medium text-foreground"
        />
        <span className="block truncate text-xs text-muted">{subtitle}</span>
      </span>
    </>
  );

  return (
    <div
      className={`group flex min-w-0 items-stretch overflow-hidden rounded-xl border border-border/60 bg-surface transition-colors hover:bg-surface-muted/60 ${className}`}
    >
      {href ? (
        <Link
          href={href}
          className="flex min-w-0 flex-1 items-stretch text-left focus-visible:outline-2 focus-visible:outline-accent"
        >
          {content}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-stretch">{content}</div>
      )}
      {trailingContent && (
        <div className="hidden shrink-0 items-center px-3 sm:flex">
          {trailingContent}
        </div>
      )}
      {secondaryAction && (
        <div className="flex shrink-0 items-center px-1">{secondaryAction}</div>
      )}
      <button
        type="button"
        aria-label={playLabel}
        disabled={playDisabled || !onPlay}
        onClick={onPlay}
        className="mr-3 flex h-10 w-10 shrink-0 cursor-pointer items-center self-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
      </button>
    </div>
  );
}
