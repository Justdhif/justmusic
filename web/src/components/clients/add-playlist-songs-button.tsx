"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ListPlus, Search } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { formatDuration, musicApi } from "@/lib/api-client";
import { libraryClient } from "@/lib/library-client";
import type { TrackSummary } from "@/types/music";

class PlaylistSongsAddError extends Error {
  constructor(
    message: string,
    readonly completedTrackIds: string[],
  ) {
    super(message);
    this.name = "PlaylistSongsAddError";
  }
}

export function AddPlaylistSongsButton({
  playlistId,
  playlistName,
  existingTrackIds,
}: {
  playlistId: string;
  playlistName: string;
  existingTrackIds: string[];
}) {
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [debouncedSearchText, setDebouncedSearchText] = useState("");
  const [selectedTracks, setSelectedTracks] = useState<TrackSummary[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchInputId = useId();
  const dialogTitleId = useId();
  const queryClient = useQueryClient();
  const normalizedSearchText = searchText.trim();

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedSearchText(normalizedSearchText),
      350,
    );
    return () => clearTimeout(timer);
  }, [normalizedSearchText]);

  const homeQuery = useQuery({
    queryKey: ["home"],
    queryFn: musicApi.getHome,
    enabled: open && normalizedSearchText.length === 0,
  });
  const searchQuery = useQuery({
    queryKey: ["search", debouncedSearchText, "tracks"],
    queryFn: () => musicApi.search(debouncedSearchText, "tracks"),
    enabled:
      open &&
      normalizedSearchText.length > 0 &&
      debouncedSearchText.length > 0,
  });
  const addTracks = useMutation({
    mutationFn: async (tracks: TrackSummary[]) => {
      const completedTrackIds: string[] = [];
      for (const track of tracks) {
        try {
          await libraryClient.addTrackToPlaylist(playlistId, track);
          completedTrackIds.push(track.id);
        } catch (error) {
          throw new PlaylistSongsAddError(
            error instanceof Error ? error.message : "Request failed.",
            completedTrackIds,
          );
        }
      }
      return completedTrackIds;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlist", playlistId] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
      setOpen(false);
      setSelectedTracks([]);
      setSearchText("");
    },
    onError: (error) => {
      if (!(error instanceof PlaylistSongsAddError)) return;
      if (error.completedTrackIds.length === 0) return;
      setSelectedTracks((tracks) =>
        tracks.filter((track) => !error.completedTrackIds.includes(track.id)),
      );
      void queryClient.invalidateQueries({ queryKey: ["playlist", playlistId] });
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
    },
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const homeTracks = [
    ...(homeQuery.data?.recommended ?? []),
    ...(homeQuery.data?.trending ?? []),
  ];
  const tracks = normalizedSearchText
    ? searchQuery.data?.tracks ?? []
    : Array.from(new Map(homeTracks.map((track) => [track.id, track])).values());
  const waitingForSearch =
    normalizedSearchText.length > 0 &&
    normalizedSearchText !== debouncedSearchText;
  const resultsLoading = normalizedSearchText
    ? waitingForSearch || searchQuery.isLoading
    : homeQuery.isLoading;
  const resultsError = normalizedSearchText
    ? searchQuery.isError
    : homeQuery.isError;
  const existingIds = new Set(existingTrackIds);
  const selectedIds = new Set(selectedTracks.map((track) => track.id));

  const openDialog = () => {
    setSearchText("");
    setDebouncedSearchText("");
    setSelectedTracks([]);
    addTracks.reset();
    setOpen(true);
  };

  const closeDialog = () => {
    setOpen(false);
    setSelectedTracks([]);
    setSearchText("");
    addTracks.reset();
  };

  return (
    <>
      <button
        type="button"
        aria-label="Tambah lagu"
        title="Tambah lagu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openDialog}
        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <ListPlus className="h-5 w-5" aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onCancel={(event) => {
          if (addTracks.isPending) event.preventDefault();
        }}
        onClose={closeDialog}
        className="m-auto max-h-[85dvh] w-[min(42rem,calc(100vw-2rem))] max-w-2xl rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/55"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="space-y-4 border-b border-border/60 p-5">
            <div>
              <h2 id={dialogTitleId} className="text-lg font-semibold">
                Tambahkan lagu
              </h2>
              <p className="mt-1 text-sm text-muted">
                Pilih satu atau beberapa lagu untuk playlist{" "}
                <span className="font-medium text-foreground">
                  {playlistName}
                </span>
                .
              </p>
            </div>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <label htmlFor={searchInputId} className="sr-only">
                Cari lagu
              </label>
              <input
                id={searchInputId}
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Cari judul lagu atau artis..."
                className="min-h-11 w-full rounded-xl border border-border/70 bg-background py-2 pl-10 pr-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              />
            </div>
          </div>

          <div className="min-h-40 flex-1 overflow-y-auto p-3">
            {resultsLoading ? (
              <p className="py-8 text-center text-sm text-muted">
                Memuat lagu...
              </p>
            ) : resultsError ? (
              <div className="space-y-3 py-8 text-center">
                <p role="alert" className="text-sm text-destructive">
                  Lagu gagal dimuat.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void (normalizedSearchText
                      ? searchQuery.refetch()
                      : homeQuery.refetch())
                  }
                  className="min-h-10 rounded-lg border border-border px-3 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Coba lagi
                </button>
              </div>
            ) : tracks.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">
                {normalizedSearchText
                  ? "Lagu tidak ditemukan."
                  : "Belum ada lagu yang ditampilkan."}
              </p>
            ) : (
              <fieldset
                disabled={addTracks.isPending}
                className="space-y-1"
              >
                <legend className="sr-only">Pilih lagu</legend>
                {tracks.map((track) => {
                  const alreadyAdded = existingIds.has(track.id);
                  return (
                    <label
                      key={track.id}
                      className={`flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                        alreadyAdded
                          ? "cursor-not-allowed opacity-55"
                          : "cursor-pointer hover:bg-surface-muted"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedIds.has(track.id)}
                        disabled={alreadyAdded}
                        onChange={(event) => {
                          setSelectedTracks((selected) =>
                            event.target.checked
                              ? [...selected, track]
                              : selected.filter(
                                  (item) => item.id !== track.id,
                                ),
                          );
                        }}
                        className="h-4 w-4 shrink-0 accent-accent"
                      />
                      <Artwork
                        src={track.artworkUrl}
                        alt={track.title}
                        className="h-10 w-10 shrink-0 rounded-lg"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {track.title}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {track.artist}
                          {alreadyAdded ? " · Sudah di playlist" : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-muted">
                        {formatDuration(track.durationSec)}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            )}
          </div>

          {addTracks.isError && (
            <p role="alert" className="px-5 pb-2 text-sm text-destructive">
              {addTracks.error instanceof PlaylistSongsAddError &&
              addTracks.error.completedTrackIds.length > 0
                ? `Sebagian lagu berhasil ditambahkan. Pilihan yang tersisa bisa dicoba lagi. ${addTracks.error.message}`
                : `Lagu gagal ditambahkan. ${addTracks.error.message}`}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-border/60 p-4">
            <button
              type="button"
              onClick={closeDialog}
              disabled={addTracks.isPending}
              className="min-h-11 rounded-lg px-4 text-sm text-muted hover:bg-surface-muted hover:text-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => addTracks.mutate(selectedTracks)}
              disabled={selectedTracks.length === 0 || addTracks.isPending}
              className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {addTracks.isPending
                ? "Menyimpan..."
                : `Simpan${selectedTracks.length ? ` (${selectedTracks.length})` : ""}`}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
