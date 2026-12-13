"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ellipsis, Music2, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { PlaylistCover } from "@/components/ui/playlist-cover";
import { ErrorState, LoadingState } from "@/components/ui/state-box";
import { libraryClient } from "@/lib/library-client";

export function PlaylistFormClient({ editing = false }: { editing?: boolean }) {
  const params = useParams<{ id?: string }>();
  const playlistId = editing ? params.id : undefined;
  const router = useRouter();
  const queryClient = useQueryClient();
  const initialized = useRef(false);
  const filePreviewUrl = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fieldsRef = useRef<HTMLDivElement | null>(null);
  const coverMenuRef = useRef<HTMLDivElement | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [removeExistingCover, setRemoveExistingCover] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [coverMenuOpen, setCoverMenuOpen] = useState(false);
  const [previewSize, setPreviewSize] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const playlistQuery = useQuery({
    queryKey: ["playlist", playlistId],
    queryFn: () => libraryClient.getPlaylist(playlistId!),
    enabled: Boolean(playlistId),
  });
  const playlist = playlistQuery.data;

  useEffect(() => {
    if (!playlist || initialized.current) return;
    initialized.current = true;
    setName(playlist.name);
    setDescription(playlist.description ?? "");
  }, [playlist]);

  useEffect(
    () => () => {
      if (filePreviewUrl.current) URL.revokeObjectURL(filePreviewUrl.current);
    },
    [],
  );

  useEffect(() => {
    const fields = fieldsRef.current;
    if (!fields) return;

    const desktopLayout = window.matchMedia("(min-width: 640px)");
    const syncPreviewSize = () => {
      if (!desktopLayout.matches) {
        setPreviewSize(null);
        return;
      }

      const nextSize = Math.ceil(fields.getBoundingClientRect().height);
      setPreviewSize((currentSize) =>
        currentSize === nextSize ? currentSize : nextSize,
      );
    };
    const observer = new ResizeObserver(syncPreviewSize);
    observer.observe(fields);
    desktopLayout.addEventListener("change", syncPreviewSize);

    return () => {
      observer.disconnect();
      desktopLayout.removeEventListener("change", syncPreviewSize);
    };
  }, []);

  useEffect(() => {
    if (!coverMenuOpen) return;

    function onMouseDown(event: MouseEvent) {
      if (
        coverMenuRef.current &&
        !coverMenuRef.current.contains(event.target as Node)
      ) {
        setCoverMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCoverMenuOpen(false);
    }

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [coverMenuOpen]);

  if (editing && playlistQuery.isLoading) {
    return <LoadingState label="Memuat playlist..." />;
  }
  if (editing && (playlistQuery.isError || !playlist)) {
    return (
      <div className="space-y-4">
        <Link href="/library" className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground">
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSaving(true);
    let uploadedImageUrl: string | null = null;
    let playlistSaved = false;

    try {
      if (coverFile) {
        uploadedImageUrl = await libraryClient.uploadPlaylistCover(coverFile);
      }

      const input = {
        name: name.trim(),
        description: description.trim(),
        coverUrl:
          uploadedImageUrl ??
          (removeExistingCover ? null : playlist?.coverUrl ?? null),
      };
      const saved = editing
        ? await libraryClient.updatePlaylist(playlistId!, input)
        : await libraryClient.createPlaylist(input);
      playlistSaved = true;

      await queryClient.invalidateQueries({ queryKey: ["playlists"] });
      await queryClient.invalidateQueries({
        queryKey: ["playlist", saved.id],
      });
      router.push(`/playlist/${encodeURIComponent(saved.id)}`);
      router.refresh();
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "Playlist gagal disimpan.";
      if (uploadedImageUrl && !playlistSaved) {
        try {
          await libraryClient.deleteUploadedPlaylistCover(uploadedImageUrl);
        } catch (cleanupError) {
          console.error("Could not clean up unused playlist cover", cleanupError);
          setErrorMessage(`${reason} File thumbnail sementara juga gagal dihapus.`);
          setSaving(false);
          return;
        }
      }
      setErrorMessage(reason);
    } finally {
      setSaving(false);
    }
  }

  function handleFileChange(file: File | undefined) {
    setErrorMessage(null);
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      clearSelectedFile();
      setErrorMessage("Gunakan file PNG, JPEG, atau WEBP.");
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      clearSelectedFile();
      setErrorMessage("Ukuran gambar maksimal 5 MB.");
      return;
    }
    if (filePreviewUrl.current) URL.revokeObjectURL(filePreviewUrl.current);
    filePreviewUrl.current = URL.createObjectURL(file);
    setFilePreview(filePreviewUrl.current);
    setCoverFile(file);
    setRemoveExistingCover(false);
  }

  function clearSelectedFile() {
    if (filePreviewUrl.current) URL.revokeObjectURL(filePreviewUrl.current);
    filePreviewUrl.current = null;
    setFilePreview(null);
    setCoverFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeCover() {
    clearSelectedFile();
    setRemoveExistingCover(Boolean(editing && playlist?.coverUrl));
    setCoverMenuOpen(false);
  }

  function openCoverPicker() {
    setCoverMenuOpen(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  }

  const previewArtworks = playlist?.tracks
    .map((track) => track.artworkUrl)
    .filter((url): url is string => Boolean(url))
    .slice(0, 4);
  const currentCoverUrl = removeExistingCover ? null : playlist?.coverUrl;
  const hasCustomCover = Boolean(filePreview || currentCoverUrl);
  const hasPreviewArtwork = Boolean(
    filePreview || currentCoverUrl || previewArtworks?.length,
  );
  return (
    <div className="space-y-6">
      <Link
        href={editing && playlistId ? `/playlist/${encodeURIComponent(playlistId)}` : "/library"}
        className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {editing ? "Kembali ke playlist" : "Kembali ke koleksi"}
      </Link>

      <header className="space-y-1">
        <h1 className="font-display text-2xl tracking-wide text-foreground sm:text-3xl">
          {editing ? "Edit playlist" : "Buat playlist"}
        </h1>
        <p className="text-sm text-muted">
          Atur nama, deskripsi, dan tampilan thumbnail playlist.
        </p>
      </header>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-6"
      >
        <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-stretch">
          <div
            ref={coverMenuRef}
            onDragEnter={(event) => {
              event.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={(event) => {
              const nextTarget = event.relatedTarget;
              if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                setIsDraggingFile(false);
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              setIsDraggingFile(false);
              handleFileChange(event.dataTransfer.files[0]);
            }}
            style={previewSize ? { width: `${previewSize}px` } : undefined}
            className={`group relative mx-auto aspect-square w-40 overflow-hidden rounded-xl sm:mx-0 ${
              isDraggingFile ? "ring-2 ring-accent ring-offset-2 ring-offset-background" : ""
            }`}
          >
            {hasPreviewArtwork ? (
              <PlaylistCover
                name={name || "Playlist"}
                coverUrl={filePreview ?? currentCoverUrl}
                artworkUrls={filePreview || currentCoverUrl ? [] : previewArtworks}
                className="h-full w-full rounded-xl"
              />
            ) : (
              <div
                role="img"
                aria-label={`${name || "Playlist"} thumbnail`}
                className="flex h-full w-full items-center justify-center rounded-xl bg-primary text-muted"
              >
                {isDraggingFile ? (
                  <span className="pointer-events-none flex flex-col items-center gap-2 text-accent">
                    <Pencil className="h-10 w-10" aria-hidden="true" />
                    <span className="text-sm font-medium">Lepaskan gambar di sini</span>
                  </span>
                ) : (
                  <>
                    <Music2
                      className="h-12 w-12 group-hover:hidden group-focus-within:hidden"
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none hidden flex-col items-center gap-2 text-accent group-hover:flex group-focus-within:flex">
                      <Pencil className="h-10 w-10" aria-hidden="true" />
                      <span className="text-sm font-medium">Pilih gambar</span>
                    </span>
                  </>
                )}
              </div>
            )}
            {!hasCustomCover && (
              <label
                htmlFor="playlist-cover-file"
                className="absolute inset-0 cursor-pointer rounded-xl"
              >
                <span className="sr-only">Pilih gambar playlist</span>
              </label>
            )}
            {hasCustomCover && (
              <button
                type="button"
                onClick={() => setCoverMenuOpen((open) => !open)}
                aria-label="Opsi foto playlist"
                aria-expanded={coverMenuOpen}
                aria-haspopup="menu"
                className="absolute right-2 top-2 z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Ellipsis className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            {coverMenuOpen && hasCustomCover && (
              <div
                role="menu"
                aria-label="Opsi foto playlist"
                className="absolute right-2 top-12 z-20 w-40 rounded-lg border border-border/80 bg-surface p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={openCoverPicker}
                  className="w-full cursor-pointer rounded-md px-2.5 py-2 text-left text-sm text-foreground transition-colors hover:bg-surface-muted"
                >
                  Ganti foto
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={removeCover}
                  className="w-full cursor-pointer rounded-md px-2.5 py-2 text-left text-sm text-destructive transition-colors hover:bg-surface-muted"
                >
                  Hapus foto
                </button>
              </div>
            )}
            <input
              ref={fileInputRef}
              id="playlist-cover-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                handleFileChange(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
              className="sr-only"
            />
          </div>
          <div
            ref={fieldsRef}
            className="min-w-0 space-y-4 sm:flex sm:h-full sm:flex-col sm:gap-4 sm:space-y-0"
          >
            <div className="space-y-1.5">
              <label htmlFor="playlist-name" className="text-sm font-medium text-foreground">
                Nama playlist
              </label>
              <input
                id="playlist-name"
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Contoh: Lagu favorit"
                className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>
            <div className="space-y-1.5 sm:flex sm:min-h-0 sm:flex-1 sm:flex-col sm:gap-1.5 sm:space-y-0">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="playlist-description" className="text-sm font-medium text-foreground">
                  Deskripsi <span className="font-normal text-muted">(opsional)</span>
                </label>
                <p className="shrink-0 text-[11px] text-muted">
                  {description.length}/500
                </p>
              </div>
              <textarea
                id="playlist-description"
                maxLength={500}
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Ceritakan tentang playlist ini..."
                className="w-full resize-none rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none sm:min-h-0 sm:flex-1"
              />
            </div>
          </div>
        </div>

        <p className="text-xs text-muted">
          Thumbnail opsional · PNG, JPEG, atau WEBP · maks. 5 MB. Hover lalu klik preview, atau
          seret gambar ke sana. Jika tidak memilih gambar, thumbnail otomatis menggunakan cover
          hingga empat lagu pertama.
        </p>

        {errorMessage && (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:justify-end">
          <Link
            href={editing && playlistId ? `/playlist/${encodeURIComponent(playlistId)}` : "/library"}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border/70 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : editing ? "Simpan perubahan" : "Buat playlist"}
          </button>
        </div>
      </form>
    </div>
  );
}
