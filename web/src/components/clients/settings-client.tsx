"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ShieldCheck, SlidersHorizontal, Trash2, Upload } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { libraryClient } from "@/lib/library-client";
import {
  getUserInitials,
  isGoogleAvatarUrl,
  MAX_AVATAR_FILE_SIZE,
  updateUserAvatar,
  uploadAvatarFile,
} from "@/lib/profile-avatar";

export function SettingsClient() {
  const { data: session } = authClient.useSession();
  const [status, setStatus] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  async function handleClearHistory() {
    await libraryClient.clearHistory();
    setStatus("Listening history cleared.");
  }

  async function handleAvatarChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    setAvatarError(null);
    setStatus(null);
    setAvatarLoading(true);
    try {
      const imageUrl = await uploadAvatarFile(file);
      await updateUserAvatar(imageUrl);
      setStatus("Profile photo updated.");
    } catch (error) {
      setAvatarError(
        error instanceof Error ? error.message : "Avatar upload failed",
      );
    } finally {
      setAvatarLoading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl tracking-wide text-foreground sm:text-3xl">
          Settings
        </h1>
        <p className="text-sm text-muted">
          Manage playback preferences and listening history.
        </p>
      </header>

      {status && (
        <p
          role="status"
          className="rounded-xl border border-border/70 bg-surface px-4 py-2.5 text-xs text-accent"
        >
          {status}
        </p>
      )}

      {session?.user && (
        <section className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-surface p-5 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-lg font-semibold text-on-accent">
            {session.user.image ? (
              <Image
                src={session.user.image}
                alt=""
                width={64}
                height={64}
                unoptimized
                className="h-full w-full object-cover"
              />
            ) : (
              getUserInitials(session.user.name)
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              Profile photo
            </h2>
            <p className="text-xs text-muted">
              PNG, JPEG, or WEBP. Maximum file size:{" "}
              {MAX_AVATAR_FILE_SIZE / 1024 / 1024} MB.
            </p>
            {session.user.image && isGoogleAvatarUrl(session.user.image) && (
              <p role="status" className="pt-1 text-xs text-accent">
                The Google photo is still hosted by Google and has not been
                saved to Neon storage. Check storage setup or upload it here.
              </p>
            )}
            {avatarError && (
              <p role="alert" className="pt-1 text-xs text-destructive">
                {avatarError}
              </p>
            )}
          </div>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(event) => void handleAvatarChange(event)}
            aria-label="Choose a profile photo"
          />
          <button
            type="button"
            disabled={avatarLoading}
            onClick={() => avatarInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border/70 bg-surface-muted px-4 py-2.5 text-xs font-medium text-foreground hover:bg-primary disabled:cursor-wait disabled:opacity-70"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{avatarLoading ? "Uploading..." : "Upload photo"}</span>
          </button>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-border/70 bg-surface p-5">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal
              className="h-5 w-5 text-accent"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-foreground">
              Appearance & Audio
            </h2>
          </div>
          <div className="space-y-2 text-sm text-muted">
            <div className="flex items-center justify-between rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
              <span>Theme</span>
              <span className="font-medium text-foreground">OLED Dark</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
              <span>Language</span>
              <span className="font-medium text-foreground">English / ID</span>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-border/70 bg-surface p-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">
              Account & Storage
            </h2>
          </div>
          <p className="text-xs text-muted">
            {session?.user
              ? `Signed in as ${session.user.email}.`
              : "Account details are unavailable."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleClearHistory()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border/70 bg-surface-muted px-4 py-2 text-xs font-medium text-foreground hover:bg-primary"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear listening history</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
