"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { MediaItem } from "@/components/ui/media-item";
import { ErrorState, LoadingState } from "@/components/ui/state-box";
import { formatDuration, musicApi } from "@/lib/api-client";
import { usePlayerStore } from "@/stores/player-store";

export function ArtistDetailClient() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const playTrack = usePlayerStore((state) => state.playTrack);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["artist", id],
    queryFn: () => musicApi.getArtist(id),
  });

  if (isLoading) return <LoadingState label="Loading artist..." />;

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link href="/search" className="inline-flex items-center gap-2 text-xs text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to search</span>
        </Link>
        <ErrorState message="Artist could not be loaded." onRetry={() => void refetch()} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link href="/search" className="inline-flex items-center gap-2 text-xs text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to search</span>
      </Link>

      <header className="flex items-center gap-5 rounded-2xl border border-border/70 bg-surface p-6">
        <Artwork
          src={data.artworkUrl}
          alt={data.name}
          kind="artist"
          className="h-20 w-20 rounded-full"
          iconClassName="h-9 w-9"
        />
        <div>
          <span className="inline-block rounded-md bg-surface-muted px-2 py-0.5 text-[11px] uppercase text-muted">
            {data.provider}
          </span>
          <h1 className="mt-1 font-display text-2xl text-foreground sm:text-3xl">
            {data.name}
          </h1>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Top tracks</h2>
        {data.topTracks.length === 0 ? (
          <p className="text-xs text-muted">No tracks listed.</p>
        ) : (
          <div className="space-y-3">
            {data.topTracks.map((track) => (
              <MediaItem
                mode="list"
                type="track"
                key={track.id}
                title={track.title}
                subtitle={track.artist}
                artworkUrl={track.artworkUrl}
                href={`/track/${encodeURIComponent(track.id)}`}
                trailingContent={
                  <span className="shrink-0 text-xs text-muted">
                    {formatDuration(track.durationSec)}
                  </span>
                }
                onPlay={() => void playTrack(track, data.topTracks)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
