"use client";

import Link from "next/link";
import { useRouter } from "nextjs-toploader/app";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Download,
  Loader2,
  ListMusic,
  Search,
} from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { Artwork } from "@/components/ui/artwork";
import { DescriptionInput } from "@/components/ui/description-input";
import { PlaylistCover } from "@/components/ui/playlist-cover";
import { TextInput } from "@/components/ui/text-input";
import { formatDuration } from "@/lib/api-client";
import { libraryClient } from "@/lib/library-client";
import type { PlaylistImportPreview } from "@/lib/library-client";

export function PlaylistImportClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<PlaylistImportPreview | null>(null);
  const [playlistName, setPlaylistName] = useState("");
  const [description, setDescription] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);

  const matchedTracks =
    preview?.tracks.flatMap((item) =>
      item.matchedTrack
        ? [
            {
              title: item.matchedTrack.title,
              artist: item.matchedTrack.artist,
              durationSec: item.matchedTrack.durationSec,
              artworkUrl: item.matchedTrack.artworkUrl,
              provider: "ytmusic" as const,
              externalId: item.matchedTrack.externalId,
            },
          ]
        : [],
    ) ?? [];
  const unmatchedCount = (preview?.tracks.length ?? 0) - matchedTracks.length;

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setPreview(null);
    setPreviewing(true);
    try {
      const imported = await libraryClient.previewPlaylistImport(url.trim());
      setPreview(imported);
      setPlaylistName(imported.name);
      setDescription(imported.description ?? "");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Playlist gagal dibaca.",
      );
    } finally {
      setPreviewing(false);
    }
  }

  async function handleSave() {
    if (!preview || matchedTracks.length === 0) return;
    setErrorMessage(null);
    setSaving(true);
    try {
      const playlist = await libraryClient.saveImportedPlaylist({
        name: playlistName,
        description: description.trim() || undefined,
        coverUrl: preview.coverUrl ?? null,
        tracks: matchedTracks,
      });
      await queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast.success("Playlist berhasil diimpor.");
      router.push(`/playlist/${encodeURIComponent(playlist.id)}`);
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Playlist gagal disimpan.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-7 pb-8 sm:space-y-9">
      <header className="space-y-4">
        <Link
          href="/library"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg pr-2 text-sm text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke koleksi
        </Link>
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Koleksi musik
          </p>
          <h1 className="font-display text-3xl tracking-wide text-foreground sm:text-4xl">
            Import playlist
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Bawa playlist favoritmu ke JustMusic. Periksa dulu lagu yang
            tersedia sebelum menyimpannya.
          </p>
        </div>
      </header>

      <form
        onSubmit={(event) => void handlePreview(event)}
        className="max-w-3xl space-y-3"
      >
        <div>
          <label
            htmlFor="playlist-url"
            className="text-sm font-semibold text-foreground"
          >
            Tautan playlist
          </label>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Mendukung playlist publik Spotify dan YouTube Music.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <TextInput
            id="playlist-url"
            type="url"
            required
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              setPreview(null);
              setErrorMessage(null);
            }}
            placeholder="Tempel tautan playlist di sini"
            className="min-h-12"
            wrapperClassName="flex-1"
          />
          <button
            type="submit"
            disabled={previewing || saving}
            className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {previewing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            {previewing ? "Membaca playlist..." : "Tampilkan preview"}
          </button>
        </div>

        <p className="text-xs leading-relaxed text-muted">
          Playlist privat atau lebih dari 250 lagu belum didukung. Lagu Spotify
          dicocokkan ke YouTube Music; hanya lagu yang cocok yang akan disimpan.
        </p>

        {errorMessage && !preview && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {errorMessage}
          </p>
        )}
      </form>

      {preview && (
        <div className="space-y-5 sm:space-y-6">
          <section
            aria-labelledby="playlist-preview-heading"
            className="space-y-5"
          >
            <div className="grid gap-5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-7">
              <PlaylistCover
                coverUrl={preview.coverUrl}
                artworkUrls={preview.tracks.map(
                  (item) =>
                    item.matchedTrack?.artworkUrl ??
                    item.sourceArtworkUrl ??
                    null,
                )}
                name={playlistName || preview.name}
                className="h-32 w-32 rounded-2xl sm:h-36 sm:w-36"
              />
              <div className="min-w-0 space-y-4">
                <div className="space-y-2">
                  <h2
                    id="playlist-preview-heading"
                    className="sr-only"
                  >
                    {playlistName || preview.name}
                  </h2>
                  <label
                    htmlFor="playlist-name"
                    className="sr-only"
                  >
                    Nama playlist
                  </label>
                  <TextInput
                    id="playlist-name"
                    value={playlistName}
                    maxLength={120}
                    onChange={(event) => setPlaylistName(event.target.value)}
                    className="min-h-12 font-display text-2xl leading-tight tracking-wide sm:text-3xl"
                  />
                </div>

                <div className="max-w-md space-y-2">
                  <div className="flex items-end justify-between gap-3">
                    <p className="text-sm font-medium text-foreground">
                      {matchedTracks.length}{" "}
                      <span className="font-normal text-muted">
                        dari {preview.tracks.length} lagu tersedia
                      </span>
                    </p>
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {Math.round(
                        (matchedTracks.length /
                          Math.max(preview.tracks.length, 1)) *
                          100,
                      )}
                      %
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Lagu yang tersedia untuk disimpan"
                    aria-valuemin={0}
                    aria-valuemax={preview.tracks.length}
                    aria-valuenow={matchedTracks.length}
                    aria-valuetext={`${matchedTracks.length} dari ${preview.tracks.length} lagu tersedia`}
                    className="h-2 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-300"
                      style={{
                        width: `${(matchedTracks.length / Math.max(preview.tracks.length, 1)) * 100}%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {matchedTracks.length} cocok
                    </span>
                    {unmatchedCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                        <CircleAlert
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {unmatchedCount} belum ditemukan
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-border/50 pt-5">
              <label
                htmlFor="playlist-description"
                className="text-sm font-semibold text-foreground"
              >
                Deskripsi playlist
              </label>
              <DescriptionInput
                id="playlist-description"
                value={description}
                maxLength={500}
                rows={3}
                placeholder="Tambahkan deskripsi (opsional)"
                onChange={(event) => setDescription(event.target.value)}
                className="min-h-24"
              />
            </div>
          </section>

          <section
            aria-labelledby="playlist-tracklist-heading"
            className="space-y-3"
          >
            <div className="flex flex-col gap-3 border-b border-border/50 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <ListMusic
                  className="h-5 w-5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div>
                  <h3
                    id="playlist-tracklist-heading"
                    className="text-sm font-semibold text-foreground"
                  >
                    Daftar lagu
                  </h3>
                  <p className="text-xs text-muted">
                    {preview.tracks.length} lagu dari playlist sumber
                  </p>
                </div>
              </div>
              {unmatchedCount > 0 && (
                <p className="inline-flex items-start gap-1.5 text-xs leading-relaxed text-muted">
                  <CircleAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {unmatchedCount} lagu belum ditemukan di YouTube Music dan
                    tidak akan ikut disimpan.
                  </span>
                </p>
              )}
            </div>

            <ol className="divide-y divide-border/50">
              {preview.tracks.map((item, index) => {
                const track = item.matchedTrack;
                return (
                  <li
                    key={`${track?.id ?? item.sourceTitle}-${index}`}
                    className="group flex min-w-0 items-center gap-3 py-3 transition-colors hover:bg-surface/50 sm:gap-4 sm:px-2"
                  >
                    <span className="w-6 shrink-0 text-right font-mono text-xs tabular-nums text-muted/80">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Artwork
                      src={track?.artworkUrl ?? item.sourceArtworkUrl}
                      alt=""
                      className="h-11 w-11 rounded-lg sm:h-12 sm:w-12"
                      iconClassName="h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {track?.title ?? item.sourceTitle}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {track?.artist ?? item.sourceArtist}
                        {track?.durationSec
                          ? ` · ${formatDuration(track.durationSec)}`
                          : ""}
                      </p>
                    </div>
                    {track ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1.5 text-[11px] font-medium text-accent">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Bisa diputar</span>
                        <span className="sm:hidden">Cocok</span>
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1.5 text-[11px] font-medium text-muted">
                        <CircleAlert
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span className="hidden sm:inline">Tidak ditemukan</span>
                        <span className="sm:hidden">Tidak cocok</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="flex flex-col gap-4 border-t border-border/50 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Siap ditambahkan ke koleksi?
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {matchedTracks.length} lagu yang cocok akan disimpan bersama
                cover dan detail playlist.
              </p>
            </div>
            <button
              type="button"
              disabled={
                saving || matchedTracks.length === 0 || !playlistName.trim()
              }
              onClick={() => void handleSave()}
              className="inline-flex min-h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {saving
                ? "Menyimpan..."
                : `Simpan playlist · ${matchedTracks.length}`}
            </button>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {errorMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
