"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Home,
  Library,
  LogOut,
  Search,
  Settings,
  X,
} from "lucide-react";
import logo from "@/assets/logo.webp";
import { authClient } from "@/lib/auth-client";
import {
  isGoogleAvatarUrl,
  getUserInitials,
  storeGoogleAvatar,
  updateUserAvatar,
} from "@/lib/profile-avatar";
import { LyricsClient } from "./clients/lyrics-client";
import { NowPlayingClient } from "./clients/now-playing-client";
import { AudioEngine } from "./audio-engine";
import { LibrarySidebar } from "./library-sidebar";
import { MiniPlayer } from "./mini-player";
import { OverlayScrollArea } from "./ui/overlay-scroll-area";
import { SleepTimerMenu } from "./ui/sleep-timer-menu";
import { PlaybackVisualModeControl } from "./ui/playback-visual-mode-control";
import { InstallAppButton } from "./install-app-button";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/library", label: "Library", icon: Library },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [showLyrics, setShowLyrics] = useState(false);
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isDesktopNowPlayingVisible, setIsDesktopNowPlayingVisible] =
    useState(true);
  const [isDesktopViewport, setIsDesktopViewport] = useState(true);
  const shouldReduceMotion = useReducedMotion();
  const sessionUserId = session?.user?.id;
  const sessionUserImage = session?.user?.image;
  const nowPlayingPanelRef = useRef<HTMLElement | null>(null);
  const closeNowPlayingRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const syncedGoogleAvatarsRef = useRef(new Set<string>());

  async function handleSignOut() {
    try {
      const { error } = await authClient.signOut();
      if (error) {
        console.error("Could not sign out", error);
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Could not sign out", error);
    }
  }

  useEffect(() => {
    if (
      !sessionUserId ||
      !sessionUserImage ||
      !isGoogleAvatarUrl(sessionUserImage)
    ) {
      return;
    }

    const syncKey = `${sessionUserId}:${sessionUserImage}`;
    if (syncedGoogleAvatarsRef.current.has(syncKey)) return;
    syncedGoogleAvatarsRef.current.add(syncKey);

    void storeGoogleAvatar(sessionUserImage)
      .then(updateUserAvatar)
      .catch((error: unknown) => {
        console.error(
          "Could not save Google avatar to Neon Object Storage",
          error,
        );
      });
  }, [sessionUserId, sessionUserImage]);

  const openNowPlaying = useCallback(() => {
    if (window.matchMedia("(min-width: 1280px)").matches) {
      setIsDesktopNowPlayingVisible(true);
      nowPlayingPanelRef.current?.focus();
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setIsNowPlayingOpen(true);
  }, []);

  const toggleNowPlaying = useCallback(() => {
    if (window.matchMedia("(min-width: 1280px)").matches) {
      setIsDesktopNowPlayingVisible((visible) => !visible);
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setIsNowPlayingOpen(true);
  }, []);

  useEffect(() => {
    window.addEventListener("justmusic:open-now-playing", openNowPlaying);
    return () =>
      window.removeEventListener("justmusic:open-now-playing", openNowPlaying);
  }, [openNowPlaying]);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1280px)");
    const updateViewport = () => {
      setIsDesktopViewport(desktopQuery.matches);
      if (desktopQuery.matches) setIsNowPlayingOpen(false);
    };

    updateViewport();
    desktopQuery.addEventListener("change", updateViewport);
    return () => desktopQuery.removeEventListener("change", updateViewport);
  }, []);

  function handleNowPlayingKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!isNowPlayingOpen || !nowPlayingPanelRef.current) return;

    if (event.key === "Escape") {
      event.preventDefault();
      setIsNowPlayingOpen(false);
      return;
    }

    if (event.key !== "Tab") return;

    const focusableElements =
      nowPlayingPanelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]',
      );
    const first = focusableElements.item(0);
    const last = focusableElements.item(focusableElements.length - 1);
    if (!first || !last) {
      event.preventDefault();
      nowPlayingPanelRef.current.focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  useEffect(() => {
    if (isNowPlayingOpen) {
      closeNowPlayingRef.current?.focus();
      return;
    }

    if (previousFocusRef.current?.isConnected) {
      previousFocusRef.current.focus();
    }
    previousFocusRef.current = null;
  }, [isNowPlayingOpen]);

  const isNowPlayingVisible = isDesktopViewport
    ? isDesktopNowPlayingVisible
    : isNowPlayingOpen;
  const motionDuration = shouldReduceMotion ? 0 : 0.28;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <header className="flex shrink-0 flex-col gap-3  px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-surface-muted/60"
          >
            <span className="flex h-9 w-9 items-center justify-center">
              <Image
                src={logo}
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 object-contain"
              />
            </span>
            <span className="font-display text-xl tracking-wide text-foreground">
              JustMusic
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <InstallAppButton />
            <div className="md:hidden">
              {session?.user ? (
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={() => void handleSignOut()}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-accent text-xs font-semibold text-on-accent"
                >
                  {session.user.image ? (
                    <Image
                      src={session.user.image}
                      alt=""
                      width={36}
                      height={36}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getUserInitials(session.user.name)
                  )}
                </button>
              ) : (
                <span
                  aria-label="Loading account"
                  className="h-9 w-9 animate-pulse rounded-full bg-surface-muted"
                />
              )}
            </div>
          </div>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {session?.user ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-surface-muted/50 px-3 py-1.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-xs font-semibold text-on-accent">
                {session.user.image ? (
                  <Image
                    src={session.user.image}
                    alt=""
                    width={28}
                    height={28}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getUserInitials(session.user.name)
                )}
              </span>
              <div className="min-w-0">
                <p className="max-w-36 truncate text-xs font-medium text-foreground">
                  {session.user.name}
                </p>
                <p className="max-w-36 truncate text-[11px] text-muted">
                  {session.user.email}
                </p>
              </div>
              <button
                type="button"
                aria-label="Sign out"
                onClick={() => void handleSignOut()}
                className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-surface hover:text-foreground"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <span className="h-9 w-40 animate-pulse rounded-xl bg-surface-muted" />
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1">
          {/* Desktop Split Sidebar (Top: Library, Bottom: Navigation) */}
          <aside className="hidden w-80 shrink-0 flex-col md:flex">
            <LibrarySidebar />

            <nav
              aria-label="Primary navigation"
              className="grid h-17 shrink-0 grid-cols-4 items-center bg-surface/60 px-2"
            >
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-primary text-accent shadow-sm ring-1 ring-border"
                        : "text-muted hover:bg-surface-muted/70 hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {/* Main Content */}
            <main className="min-h-0 min-w-0 flex-1 overflow-hidden bg-surface/50">
              <OverlayScrollArea
                className="h-full min-h-0 min-w-0"
                viewportClassName="h-full px-4 py-4 md:px-6 md:py-6"
                scrollbarLabel="Main content"
                resetKey={showLyrics ? "lyrics" : pathname}
              >
                <div hidden={showLyrics} className="mx-auto w-full max-w-6xl">
                  {children}
                </div>
                {showLyrics && <LyricsClient />}
              </OverlayScrollArea>
            </main>

            <AudioEngine />
            <MiniPlayer
              isLyricsVisible={showLyrics}
              onToggleNowPlaying={toggleNowPlaying}
              onToggleLyrics={() => setShowLyrics((visible) => !visible)}
            />
            <nav
              aria-label="Mobile navigation"
              className="flex h-16 shrink-0 items-center justify-around gap-1 border-t border-border/50 bg-background px-2 md:hidden"
            >
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-w-16 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "text-accent"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isNowPlayingVisible &&
            (isDesktopViewport ? (
              <motion.aside
                key="now-playing-desktop"
                ref={nowPlayingPanelRef}
                id="now-playing-panel"
                aria-labelledby="now-playing-heading"
                tabIndex={-1}
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 320, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{
                  duration: motionDuration,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="hidden min-h-0 shrink-0 flex-col overflow-hidden bg-surface/50 xl:flex"
              >
                <div className="relative flex h-full min-h-0 w-80 flex-col">
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-linear-to-b from-black/75 via-black/35 to-transparent px-4 py-3">
                    <h2
                      id="now-playing-heading"
                      className="text-sm font-semibold text-white drop-shadow-sm"
                    >
                      Now Playing
                    </h2>
                    <div className="pointer-events-auto flex items-center gap-1">
                      <PlaybackVisualModeControl />
                      <SleepTimerMenu />
                    </div>
                  </div>
                  <OverlayScrollArea
                    className="min-h-0 min-w-0 flex-1"
                    viewportClassName="h-full p-3"
                    scrollbarLabel="Now Playing"
                  >
                    <NowPlayingClient />
                  </OverlayScrollArea>
                </div>
              </motion.aside>
            ) : (
              <motion.aside
                key="now-playing-mobile"
                ref={nowPlayingPanelRef}
                id="now-playing-panel"
                aria-labelledby="now-playing-heading"
                aria-modal={true}
                onKeyDown={handleNowPlayingKeyDown}
                role="dialog"
                tabIndex={-1}
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{
                  duration: motionDuration,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="fixed inset-0 z-50 flex h-dvh w-full min-w-0 flex-col bg-background"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-linear-to-b from-black/75 via-black/35 to-transparent px-4 py-3">
                  <h2
                    id="now-playing-heading"
                    className="text-sm font-semibold text-white drop-shadow-sm"
                  >
                    Now Playing
                  </h2>
                  <div className="pointer-events-auto flex items-center gap-1">
                    <PlaybackVisualModeControl />
                    <SleepTimerMenu />
                    <button
                      ref={closeNowPlayingRef}
                      type="button"
                      aria-label="Close Now Playing"
                      onClick={() => setIsNowPlayingOpen(false)}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-black/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <OverlayScrollArea
                  className="min-h-0 min-w-0 flex-1"
                  viewportClassName="h-full p-3"
                  scrollbarLabel="Now Playing"
                >
                  <NowPlayingClient />
                </OverlayScrollArea>
              </motion.aside>
            ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
