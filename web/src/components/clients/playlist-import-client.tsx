"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Download,
  Loader2,
  Search,
} from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { Artwork } from "@/components/ui/artwork";
import { PlaylistCover } from "@/components/ui/playlist-cover";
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
    <div className="space-y-6">
      <Link
        href="/library"
        className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke koleksi
      </Link>

      <header className="space-y-1">
        <h1 className="font-display text-2xl tracking-wide text-foreground sm:text-3xl">
          Import playlist
        </h1>
        <p className="text-sm text-muted">
          Tempel link publik dari YouTube Music atau Spotify untuk melihat preview
          sebelum menyimpan.
        </p>
      </header>

      <form
        onSubmit={(event) => void handlePreview(event)}
        className="max-w-2xl space-y-4"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="playlist-url"
            className="text-sm font-medium text-foreground"
          >
            Link playlist
          </label>
          <input
            id="playlist-url"
            type="url"
            required
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              setPreview(null);
              setErrorMessage(null);
            }}
            placeholder="https://music.youtube.com/playlist?list=..."
            className="w-full rounded-xl border border-border/70 bg-surface px-3.5 py-3 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
          />
          <p className="text-xs leading-relaxed text-muted">
            Playlist privat dan playlist dengan lebih dari 250 lagu belum didukung.
            Lagu Spotify akan dicocokkan ke YouTube Music; hanya lagu yang cocok
            yang disimpan.
          </p>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={previewing || saving}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {previewing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          {previewing ? "Membaca playlist..." : "Tampilkan preview"}
        </button>
      </form>

      {preview && (
        <section
          aria-labelledby="playlist-preview-heading"
          className="max-w-3xl space-y-5 rounded-2xl border border-border/60 bg-surface/70 p-4 sm:p-6"
        >
          <div className="flex items-start gap-4">
            <PlaylistCover
              coverUrl={preview.coverUrl}
              artworkUrls={preview.tracks.map(
                (item) =>
                  item.matchedTrack?.artworkUrl ?? item.sourceArtworkUrl ?? null,
              )}
              name={playlistName || preview.name}
              className="h-24 w-24 sm:h-32 sm:w-32"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-accent">
                Preview {preview.sourceProvider === "spotify" ? "Spotify" : "YouTube Music"}
              </p>
              <h2
                id="playlist-preview-heading"
                className="font-display text-lg font-semibold text-foreground sm:text-xl"
              >
                {preview.name}
              </h2>
              <p className="text-sm text-muted">
                {matchedTracks.length} dari {preview.tracks.length} lagu bisa
                disimpan
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="playlist-name"
                className="text-sm font-medium text-foreground"
              >
                Nama playlist
              </label>
              <input
                id="playlist-name"
                value={playlistName}
                maxLength={120}
                onChange={(event) => setPlaylistName(event.target.value)}
                className="w-full rounded-lg border border-border/70 bg-background px-3 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="playlist-description"
                className="text-sm font-medium text-foreground"
              >
                Deskripsi
              </label>
              <textarea
                id="playlist-description"
                value={description}
                maxLength={500}
                rows={2}
                placeholder="Sumber tidak menyediakan deskripsi; kamu bisa menambahkannya."
                onChange={(event) => setDescription(event.target.value)}
                className="w-full resize-y rounded-lg border border-border/70 bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Lagu ({preview.tracks.length})
              </h3>
              {unmatchedCount > 0 && (
                <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  {unmatchedCount} lagu tidak cocok dan tidak akan disimpan
                </p>
              )}
            </div>

            <ol className="max-h-112 divide-y divide-border/50 overflow-y-auto rounded-xl border border-border/50">
              {preview.tracks.map((item, index) => {
                const track = item.matchedTrack;
                return (
                  <li
                    key={`${track?.id ?? item.sourceTitle}-${index}`}
                    className="flex min-w-0 items-center gap-3 px-3 py-2.5"
                  >
                    <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted">
                      {index + 1}
                    </span>
                    <Artwork
                      src={track?.artworkUrl ?? item.sourceArtworkUrl}
                      alt=""
                      className="h-10 w-10 rounded-md"
                      iconClassName="h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {track?.title ?? item.sourceTitle}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {track?.artist ?? item.sourceArtist}
                        {track?.durationSec
                          ? ` · ${formatDuration(track.durationSec)}`
                          : ""}
                      </p>
                    </div>
                    {track ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/10 px-2 py-1 text-[11px] font-medium text-accent">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Bisa diputar
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-surface-muted px-2 py-1 text-[11px] text-muted">
                        Tidak ditemukan
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-border/50 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">
              Cover dan metadata akan disimpan bersama playlist.
            </p>
            <button
              type="button"
              disabled={saving || matchedTracks.length === 0 || !playlistName.trim()}
              onClick={() => void handleSave()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? "Menyimpan..." : `Simpan playlist (${matchedTracks.length})`}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
