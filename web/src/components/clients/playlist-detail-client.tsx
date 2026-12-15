"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "nextjs-toploader/app";
import { useState } from "react";
import { ArrowLeft, Edit3, Pin, Play, Trash2 } from "lucide-react";
import { AddPlaylistSongsButton } from "@/components/clients/add-playlist-songs-button";
import { DeleteConfirmationDialog } from "@/components/ui/delete-confirmation-dialog";
import { MediaItem } from "@/components/ui/media-item";
import { PlaylistCover } from "@/components/ui/playlist-cover";
import { ErrorState, LoadingState } from "@/components/ui/state-box";
import { libraryClient, type PlaylistTrackItem } from "@/lib/library-client";
import { formatDuration } from "@/lib/api-client";
import { usePlayerStore } from "@/stores/player-store";
import type { TrackSummary } from "@/types/music";

function toPlayableTrack(track: PlaylistTrackItem): TrackSummary | null {
  if (track.provider !== "ytmusic" || !track.externalId) return null;
  return {
    id: `ytmusic:${track.externalId}`,
    title: track.title,
    artist: track.artist || "Unknown artist",
    durationSec: track.durationSec ?? undefined,
    artworkUrl: track.artworkUrl ?? undefined,
    provider: "ytmusic",
    externalId: track.externalId,
    playable: true,
  };
}

export function PlaylistDetailClient() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [trackToRemove, setTrackToRemove] =
    useState<PlaylistTrackItem | null>(null);
  const [deletePlaylistDialogOpen, setDeletePlaylistDialogOpen] =
    useState(false);
  const playlistQuery = useQuery({
    queryKey: ["playlist", id],
    queryFn: () => libraryClient.getPlaylist(id),
  });
  const playTrack = usePlayerStore((state) => state.playTrack);
  const pinPlaylist = useMutation({
    mutationFn: (pinned: boolean) =>
      libraryClient.setPlaylistPinned(id, pinned),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlist", id] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
    },
  });
  const removeTrack = useMutation({
    mutationFn: (trackId: string) =>
      libraryClient.removeTrackFromPlaylist(id, trackId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlist", id] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      setTrackToRemove(null);
    },
  });
  const deletePlaylist = useMutation({
    mutationFn: () => libraryClient.deletePlaylist(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      void queryClient.invalidateQueries({ queryKey: ["playlist", id] });
      setDeletePlaylistDialogOpen(false);
      router.replace("/library");
      router.refresh();
    },
  });

  if (playlistQuery.isLoading)
    return <LoadingState label="Memuat playlist..." />;
  if (playlistQuery.isError || !playlistQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          href="/library"
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke koleksi
        </Link>
        <ErrorState
          message="Playlist tidak dapat dimuat."
          onRetry={() => void playlistQuery.refetch()}
        />
      </div>
    );
  }

  const playlist = playlistQuery.data;
  const artworkUrls = playlist.tracks
    .map((track) => track.artworkUrl)
    .filter((url): url is string => Boolean(url))
    .slice(0, 4);
  const playbackTracks = playlist.tracks
    .map(toPlayableTrack)
    .filter((track): track is TrackSummary => track !== null);
  const playbackTrackByPlaylistTrackId = new Map(
    playlist.tracks.map((track) => [track.id, toPlayableTrack(track)]),
  );
  const existingTrackIds = playlist.tracks.flatMap((track) =>
    track.provider && track.externalId
      ? [`${track.provider}:${track.externalId}`]
      : [],
  );
  const iconActionClass =
    "inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  return (
    <div className="space-y-6">
      <Link
        href="/library"
        className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke koleksi
      </Link>

      <header className="flex flex-col gap-5 rounded-2xl border border-border/70 bg-surface p-5 lg:p-7">
        <PlaylistCover
          name={playlist.name}
          coverUrl={playlist.coverUrl}
          artworkUrls={artworkUrls}
          className="h-40 w-40 self-center sm:h-48 sm:w-48"
        />
        <div className="min-w-0 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Playlist
          </p>
          <h1 className="mt-1 wrap-break-word font-display text-3xl tracking-wide text-foreground sm:text-4xl">
            {playlist.name}
          </h1>
          {playlist.description && (
            <p className="mx-auto mt-2 max-w-2xl whitespace-pre-wrap text-sm text-muted">
              {playlist.description}
            </p>
          )}
          <p className="mt-3 text-xs text-muted">
            {playlist.tracks.length} lagu
          </p>
        </div>
        <div className="flex w-full flex-wrap justify-center gap-2">
          <button
            type="button"
            aria-label="Putar playlist"
            title="Putar playlist"
            disabled={playbackTracks.length === 0}
            onClick={() => {
              const firstTrack = playbackTracks[0];
              if (firstTrack) void playTrack(firstTrack, playbackTracks);
            }}
            className={iconActionClass}
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
          </button>
          <AddPlaylistSongsButton
            playlistId={id}
            playlistName={playlist.name}
            existingTrackIds={existingTrackIds}
          />
          <button
            type="button"
            aria-label={playlist.isPinned ? "Unpin playlist" : "Pin playlist"}
            title={playlist.isPinned ? "Lepas pin playlist" : "Pin playlist"}
            aria-pressed={playlist.isPinned ?? false}
            disabled={pinPlaylist.isPending}
            onClick={() => pinPlaylist.mutate(!(playlist.isPinned ?? false))}
            className={`${iconActionClass} ${
              playlist.isPinned
                ? "text-accent hover:text-accent"
                : ""
            }`}
          >
            <Pin
              className={`h-5 w-5 ${playlist.isPinned ? "fill-current" : ""}`}
              aria-hidden="true"
            />
          </button>
          <Link
            aria-label="Edit playlist"
            title="Edit playlist"
            href={`/playlist/${encodeURIComponent(id)}/edit`}
            className={iconActionClass}
          >
            <Edit3 className="h-5 w-5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            aria-label="Hapus playlist"
            aria-haspopup="dialog"
            aria-expanded={deletePlaylistDialogOpen}
            title="Hapus playlist"
            disabled={deletePlaylist.isPending}
            onClick={() => {
              deletePlaylist.reset();
              setDeletePlaylistDialogOpen(true);
            }}
            className={`${iconActionClass} hover:text-destructive`}
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {pinPlaylist.isError && (
        <p role="alert" className="text-sm text-destructive">
          Playlist gagal di-pin. {pinPlaylist.error.message}
        </p>
      )}
      {deletePlaylist.isError && !deletePlaylistDialogOpen && (
        <p role="alert" className="text-sm text-destructive">
          Playlist gagal dihapus. {deletePlaylist.error.message}
        </p>
      )}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Lagu</h2>
        {playlist.tracks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/70 bg-surface/50 px-6 py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              Belum ada lagu
            </p>
            <p className="mt-1 text-xs text-muted">
              Gunakan ikon tambah lagu di atas untuk mencari dan memilih lagu.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {playlist.tracks.map((track) => {
              const playbackTrack =
                playbackTrackByPlaylistTrackId.get(track.id) ?? null;
              return (
                <MediaItem
                  mode="list"
                  type="track"
                  key={track.id}
                  title={track.title}
                  subtitle={
                    <>
                      {track.artist || "Unknown artist"}
                      {track.durationSec
                        ? ` · ${formatDuration(track.durationSec)}`
                        : ""}
                    </>
                  }
                  artworkUrl={track.artworkUrl}
                  secondaryAction={
                    <button
                      type="button"
                      aria-label={`Hapus ${track.title} dari playlist`}
                      aria-haspopup="dialog"
                      aria-expanded={trackToRemove?.id === track.id}
                      disabled={removeTrack.isPending}
                      onClick={() => {
                        removeTrack.reset();
                        setTrackToRemove(track);
                      }}
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-destructive disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  }
                  onPlay={() => {
                    if (playbackTrack) {
                      void playTrack(playbackTrack, playbackTracks);
                    }
                  }}
                  playDisabled={!playbackTrack}
                  playLabel={`Putar ${track.title}`}
                />
              );
            })}
          </div>
        )}
        {removeTrack.isError && !trackToRemove && (
          <p role="alert" className="text-sm text-destructive">
            Lagu gagal dihapus. Coba lagi.
          </p>
        )}
      </section>
      <DeleteConfirmationDialog
        open={trackToRemove !== null}
        title="Hapus lagu dari playlist?"
        description={
          <>
            {trackToRemove?.title} akan dihapus dari playlist ini. Lagu
            aslinya tidak akan dihapus dari koleksi musikmu.
          </>
        }
        confirmLabel="Hapus lagu"
        pendingLabel="Menghapus..."
        isPending={removeTrack.isPending}
        errorMessage={
          removeTrack.isError ? "Lagu gagal dihapus. Coba lagi." : undefined
        }
        onConfirm={() => {
          if (trackToRemove) removeTrack.mutate(trackToRemove.id);
        }}
        onOpenChange={(open) => {
          if (!open) setTrackToRemove(null);
        }}
      />
      <DeleteConfirmationDialog
        open={deletePlaylistDialogOpen}
        title="Hapus playlist?"
        description={
          <>
            Playlist <strong>{playlist.name}</strong> akan dihapus dari
            koleksimu. Tindakan ini tidak dapat dibatalkan.
          </>
        }
        confirmLabel="Hapus playlist"
        pendingLabel="Menghapus..."
        isPending={deletePlaylist.isPending}
        errorMessage={
          deletePlaylist.isError
            ? `Playlist gagal dihapus. ${deletePlaylist.error.message}`
            : undefined
        }
        onConfirm={() => deletePlaylist.mutate()}
        onOpenChange={setDeletePlaylistDialogOpen}
      />
    </div>
  );
}
