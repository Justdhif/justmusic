"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

interface DeferredInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] =
    useState<DeferredInstallPrompt | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean | null>(null);
  const [isPrompting, setIsPrompting] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const standaloneNavigator = navigator as Navigator & {
      standalone?: boolean;
    };
    const checkInstalled = () => {
      setIsInstalled(
        window.matchMedia("(display-mode: standalone)").matches ||
          standaloneNavigator.standalone === true,
      );
    };
    const handleBeforeInstallPrompt = (event: Event) => {
      if (
        !("prompt" in event) ||
        typeof event.prompt !== "function" ||
        !("userChoice" in event)
      ) {
        return;
      }

      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    checkInstalled();
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showInstructions && !dialog.open) dialog.showModal();
    if (!showInstructions && dialog.open) dialog.close();
  }, [showInstructions]);

  async function handleInstall() {
    if (!installPrompt) {
      setInstallError(null);
      setShowInstructions(true);
      return;
    }

    setIsPrompting(true);
    setInstallError(null);
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setIsInstalled(true);
    } catch (error) {
      setInstallError(
        error instanceof Error ? error.message : "Install prompt failed.",
      );
      setShowInstructions(true);
    } finally {
      setIsPrompting(false);
    }
  }

  if (isInstalled !== false) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Install JustMusic"
        aria-haspopup="dialog"
        aria-expanded={showInstructions}
        disabled={isPrompting}
        onClick={() => void handleInstall()}
        title="Install JustMusic"
        className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border/70 bg-surface-muted/60 px-3 text-xs font-medium text-foreground transition-colors hover:bg-primary disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">
          {isPrompting ? "Installing..." : "Install app"}
        </span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="install-app-title"
        onClose={() => setShowInstructions(false)}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/55"
      >
        <div className="space-y-4 p-5">
          <div>
            <h2 id="install-app-title" className="text-lg font-semibold">
              Install JustMusic
            </h2>
            <p className="mt-1 text-sm text-muted">
              Add JustMusic to your device for quick access from your home
              screen or apps list.
            </p>
          </div>
          {installError && (
            <p role="alert" className="text-sm text-destructive">
              Install prompt could not be opened: {installError}
            </p>
          )}
          <ol className="list-inside list-decimal space-y-2 text-sm text-muted">
            <li>
              On iPhone or iPad, tap Share in Safari, then choose Add to Home
              Screen.
            </li>
            <li>
              In Chrome or Edge, open the browser menu and choose Install
              JustMusic.
            </li>
          </ol>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="min-h-11 cursor-pointer rounded-lg px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
