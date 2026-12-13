"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { completeProfile, getProfile } from "@/lib/profile-client";
import { SubmitButton } from "@/components/ui/submit-button";

export function ProfileSetupClient() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;
  const [name, setName] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checkingProfile, setCheckingProfile] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isPending) return;
    if (!user) {
      router.replace("/login");
      return;
    }

    let active = true;
    void getProfile()
      .then(({ profile }) => {
        if (!active) return;
        if (profile?.username) {
          router.replace("/");
          return;
        }
        setCheckingProfile(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not check your profile",
        );
        setCheckingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [isPending, router, user]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    const displayName = (name ?? user?.name ?? "").trim();
    const normalizedUsername = username.trim().toLowerCase();
    try {
      if (!displayName) {
        throw new Error("Enter the name you want people to see.");
      }

      const { error: updateError } = await authClient.updateUser({
        name: displayName,
      });
      if (updateError) {
        throw new Error(updateError.message ?? "Could not save your name.");
      }

      await completeProfile({
        displayName,
        username: normalizedUsername,
      });
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save your profile",
      );
    } finally {
      setSaving(false);
    }
  }

  if (isPending || checkingProfile || !user) {
    return (
      <p role="status" className="py-4 text-center text-sm text-muted">
        Preparing your profile...
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1 text-center">
        <h1 className="font-display text-xl text-foreground">
          Finish your profile
        </h1>
        <p className="text-sm text-muted">
          Choose a display name and a unique username to continue.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="profile-display-name"
            className="text-xs font-medium text-foreground"
          >
            Name
          </label>
          <input
            id="profile-display-name"
            type="text"
            required
            maxLength={80}
            autoComplete="name"
            value={name ?? user.name ?? ""}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-xl border border-border/60 bg-black/25 px-4 py-3.5 text-sm text-foreground placeholder:text-muted focus:border-accent/70 focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-username"
            className="text-xs font-medium text-foreground"
          >
            Username
          </label>
          <input
            id="profile-username"
            type="text"
            required
            minLength={3}
            maxLength={20}
            pattern="[a-zA-Z0-9_]{3,20}"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="your_username"
            value={username}
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
            aria-describedby="profile-username-hint"
            className="w-full rounded-xl border border-border/60 bg-black/25 px-4 py-3.5 text-sm text-foreground placeholder:text-muted focus:border-accent/70 focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          <p id="profile-username-hint" className="text-xs text-muted">
            3–20 characters: lowercase letters, numbers, and underscores.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/15 px-3 py-2 text-xs text-destructive"
          >
            {error}
          </p>
        )}

        <SubmitButton
          loading={saving}
          loadingText="Saving profile..."
          className="w-full rounded-full bg-linear-to-r from-secondary to-accent py-3 text-white hover:opacity-90"
        >
          Continue
        </SubmitButton>
      </form>
    </div>
  );
}
