"use client";

import { Check, Moon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlayerStore } from "@/stores/player-store";

const SLEEP_OPTIONS = [
  { label: "Off", minutes: null },
  { label: "15 menit", minutes: 15 },
  { label: "30 menit", minutes: 30 },
  { label: "60 menit", minutes: 60 },
] as const;

export function SleepTimerMenu() {
  const sleepTimerEndsAt = usePlayerStore((s) => s.sleepTimerEndsAt);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement>(null);

  const active = sleepTimerEndsAt !== null;

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [active, sleepTimerEndsAt]);

  useEffect(() => {
    if (!active) setSelected(null);
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const remainingMinutes =
    active && sleepTimerEndsAt !== null
      ? Math.max(1, Math.ceil((Number(sleepTimerEndsAt) - now) / 60_000))
      : null;

  const handleSelect = (minutes: number | null) => {
    setSleepTimer(minutes);
    setSelected(minutes);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Sleep timer"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full p-2 text-xs transition-colors hover:bg-surface-muted ${
          active ? "text-accent" : "text-muted hover:text-foreground"
        }`}
      >
        <Moon className="h-4 w-4" aria-hidden="true" />
        {remainingMinutes !== null && <span>{remainingMinutes}m</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pilih sleep timer"
          className="absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-xl border border-border/50 bg-surface p-1 shadow-lg"
        >
          <p className="px-3 py-2 text-xs font-semibold text-muted">
            Sleep timer
          </p>
          <ul>
            {SLEEP_OPTIONS.map((opt) => {
              const isSelected =
                opt.minutes === null
                  ? !active
                  : active && selected === opt.minutes;
              return (
                <li key={opt.label}>
                  <button
                    type="button"
                    onClick={() => handleSelect(opt.minutes)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-surface-muted ${
                      isSelected ? "text-accent" : "text-foreground"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
