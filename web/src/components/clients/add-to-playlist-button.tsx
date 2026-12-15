"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ListPlus, Plus } from "lucide-react";
import { libraryClient } from "@/lib/library-client";
import type { TrackSummary } from "@/types/music";

class PlaylistAddError extends Error {
  constructor(
    message: string,
    readonly completedPlaylistIds: string[],
  ) {
    super(message);
    this.name = "PlaylistAddError";
  }
}

export function AddToPlaylistButton({
  track,
  showLabel = false,
  iconOnly = false,
}: {
  track: TrackSummary;
  showLabel?: boolean;
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const queryClient = useQueryClient();
  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => libraryClient.getPlaylists(),
    enabled: open,
  });
  const addTrack = useMutation({
    mutationFn: async (playlistIds: string[]) => {
      const completedPlaylistIds: string[] = [];
      for (const playlistId of playlistIds) {
        try {
          await libraryClient.addTrackToPlaylist(playlistId, track);
          completedPlaylistIds.push(playlistId);
        } catch (error) {
          throw new PlaylistAddError(
            error instanceof Error ? error.message : "Request failed.",
            completedPlaylistIds,
          );
        }
      }
      return completedPlaylistIds;
    },
    onSuccess: (playlistIds) => {
      toast.success(
        playlistIds.length === 1
          ? "Lagu berhasil ditambahkan ke playlist."
          : `Lagu berhasil ditambahkan ke ${playlistIds.length} playlist.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      for (const playlistId of playlistIds) {
        void queryClient.invalidateQueries({
          queryKey: ["playlist", playlistId],
        });
      }
      setOpen(false);
      setSelectedIds([]);
    },
    onError: (error) => {
      if (!(error instanceof PlaylistAddError)) return;
      if (error.completedPlaylistIds.length === 0) return;
      toast.success(
        error.completedPlaylistIds.length === 1
          ? "Lagu berhasil ditambahkan ke 1 playlist."
          : `Lagu berhasil ditambahkan ke ${error.completedPlaylistIds.length} playlist.`,
      );
      setSelectedIds((ids) =>
        ids.filter((id) => !error.completedPlaylistIds.includes(id)),
      );
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      for (const playlistId of error.completedPlaylistIds) {
        void queryClient.invalidateQueries({
          queryKey: ["playlist", playlistId],
        });
      }
    },
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const openDialog = () => {
    setSelectedIds([]);
    addTrack.reset();
    setOpen(true);
  };
  const Icon = iconOnly ? Plus : ListPlus;

  return (
    <>
      <button
        type="button"
        aria-label={`Add ${track.title} to playlists`}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={addTrack.isPending}
        onClick={openDialog}
        className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          iconOnly
            ? "h-10 w-10 rounded-full border border-white/20 bg-surface/60 text-white backdrop-blur-sm hover:bg-surface hover:text-accent"
            : `rounded-lg text-muted hover:bg-surface-muted hover:text-foreground ${showLabel ? "border border-border/70 px-3 text-xs font-medium" : "w-10"}`
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {showLabel && <span>Add to playlist</span>}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onCancel={(event) => {
          if (addTrack.isPending) event.preventDefault();
        }}
        onClose={() => {
          setOpen(false);
          setSelectedIds([]);
        }}
        className="m-auto max-h-[85dvh] w-[min(28rem,calc(100vw-2rem))] max-w-lg rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/55"
      >
        <div className="space-y-4 p-5">
          <div>
            <h2 id={dialogTitleId} className="text-base font-semibold">
              Add to playlists
            </h2>
            <p className="mt-1 truncate text-sm text-muted">{track.title}</p>
          </div>

          {playlistsQuery.isLoading ? (
            <p className="py-4 text-center text-sm text-muted">
              Loading playlists...
            </p>
          ) : playlistsQuery.isError ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">
                Could not load playlists.
              </p>
              <button
                type="button"
                onClick={() => void playlistsQuery.refetch()}
                className="min-h-10 rounded-lg border border-border px-3 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Retry
              </button>
            </div>
          ) : playlistsQuery.data?.length ? (
            <fieldset
              disabled={addTrack.isPending}
              className="max-h-[min(50dvh,20rem)] space-y-1 overflow-y-auto"
            >
              <legend className="sr-only">Choose one or more playlists</legend>
              {playlistsQuery.data.map((playlist) => (
                <label
                  key={playlist.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-surface-muted has-focus-visible:outline-2 has-focus-visible:outline-accent"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(playlist.id)}
                    onChange={(event) => {
                      setSelectedIds((ids) =>
                        event.target.checked
                          ? [...ids, playlist.id]
                          : ids.filter((id) => id !== playlist.id),
                      );
                    }}
                    className="h-4 w-4 shrink-0 accent-accent"
                  />
                  <span className="truncate">{playlist.name}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <div className="space-y-3 py-2 text-sm text-muted">
              <p>No playlists yet.</p>
              <Link
                href="/playlist/new"
                className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Create a playlist
              </Link>
            </div>
          )}

          {addTrack.isError && (
            <p role="alert" className="text-sm text-destructive">
              {addTrack.error instanceof PlaylistAddError &&
              addTrack.error.completedPlaylistIds.length > 0
                ? `Added to some playlists. The remaining selection is still available to retry. ${addTrack.error.message}`
                : `Could not add this song. ${addTrack.error.message}`}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-border/60 pt-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={addTrack.isPending}
              className="min-h-10 rounded-lg px-3 text-sm text-muted hover:bg-surface-muted hover:text-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => addTrack.mutate(selectedIds)}
              disabled={
                selectedIds.length === 0 ||
                addTrack.isPending ||
                playlistsQuery.isLoading ||
                playlistsQuery.isError
              }
              className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {addTrack.isPending
                ? "Adding..."
                : `Add${selectedIds.length ? ` (${selectedIds.length})` : ""}`}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
