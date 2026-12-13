"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { EmptyState } from "@/components/ui/state-box";
import { formatDuration, musicApi } from "@/lib/api-client";

const HOME_WORDMARK = String.raw`       ____  _______________  _____  _______ __________
      / / / / / ___/_  __/  |/  / / / / ___//  _/ ____/
 __  / / / / /\__ \ / / / /|_/ / / / /\__ \ / // /
/ /_/ / /_/ /___/ // / / /  / / /_/ /___/ // // /___
\____/\____//____//_/ /_/  /_/\____//____/___/\____/`;

export function HomeClient() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["home"],
    queryFn: musicApi.getHome,
  });

  const tracks = [...(data?.recommended ?? []), ...(data?.trending ?? [])];

  return (
    <div className="space-y-6">
      <header className="-mx-4 -mt-4 flex items-center px-6 py-4 sm:-mx-6 sm:-mt-6 sm:px-10 sm:py-5 lg:px-12">
        <h1 className="w-full">
          <span className="sr-only">JUSTMUSIC</span>
          <span className="block w-full overflow-x-auto text-left">
            <pre
              aria-hidden="true"
              className="inline-block text-left font-mono text-[clamp(9px,1.5vw,19px)] font-normal leading-[0.85] text-accent"
            >
              {HOME_WORDMARK}
            </pre>
          </span>
        </h1>
      </header>

      <section aria-labelledby="discovery-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="discovery-heading"
            className="text-lg font-semibold text-foreground"
          >
            Discover
          </h2>
          <Link
            href="/library"
            className="text-xs font-medium text-muted hover:text-foreground"
          >
            View library
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-xl border border-border/50 bg-surface/60"
              />
            ))}
          </div>
        ) : isError || tracks.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="Discovery feed unavailable offline"
            description="Start the API server or use Search to discover tracks when online."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {tracks.slice(0, 8).map((track) => (
              <Link
                key={track.id}
                href={`/track/${encodeURIComponent(track.id)}`}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface p-3.5 transition-colors hover:border-secondary hover:bg-surface-muted/60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Artwork src={track.artworkUrl} alt={track.title} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {track.artist}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {formatDuration(track.durationSec)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
