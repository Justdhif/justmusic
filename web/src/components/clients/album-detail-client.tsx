"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { ErrorState, LoadingState } from "@/components/ui/state-box";
import { formatDuration, musicApi } from "@/lib/api-client";

export function AlbumDetailClient() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["album", id],
    queryFn: () => musicApi.getAlbum(id),
  });

  if (isLoading) return <LoadingState label="Loading album..." />;

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link href="/search" className="inline-flex items-center gap-2 text-xs text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to search</span>
        </Link>
        <ErrorState message="Album could not be loaded." onRetry={() => void refetch()} />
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
          alt={data.title}
          kind="album"
          className="h-20 w-20 rounded-2xl"
          iconClassName="h-9 w-9"
        />
        <div>
          <span className="inline-block rounded-md bg-surface-muted px-2 py-0.5 text-[11px] uppercase text-muted">
            {data.provider}
          </span>
          <h1 className="mt-1 font-display text-2xl text-foreground sm:text-3xl">
            {data.title}
          </h1>
          <p className="text-sm text-muted">
            {data.artist}
            {data.releaseDate ? ` · ${data.releaseDate}` : ""}
          </p>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Tracklist</h2>
        {data.tracks.length === 0 ? (
          <p className="text-xs text-muted">No tracks listed.</p>
        ) : (
          <div className="divide-y divide-border/50 rounded-2xl border border-border/60 bg-surface">
            {data.tracks.map((track) => (
              <Link
                key={track.id}
                href={`/track/${encodeURIComponent(track.id)}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-muted/60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Artwork src={track.artworkUrl} alt={track.title} className="h-9 w-9 rounded-md" />
                  <span className="truncate text-sm text-foreground">{track.title}</span>
                </div>
                <span className="text-xs text-muted">{formatDuration(track.durationSec)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
