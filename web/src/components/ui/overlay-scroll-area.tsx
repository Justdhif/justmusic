"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type {
  KeyboardEvent,
  PointerEvent,
  ReactNode,
  UIEvent,
} from "react";

interface OverlayScrollAreaProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  onScrollChange?: (scrollTop: number) => void;
  resetKey?: string | number | boolean;
  scrollbarLabel?: string;
  viewportClassName?: string;
}

interface ScrollMetrics {
  canScroll: boolean;
  maxScroll: number;
  scrollTop: number;
  thumbHeight: number;
  thumbTop: number;
}

interface DragStart {
  maxScroll: number;
  pointerId: number;
  scrollTop: number;
  thumbTravel: number;
  y: number;
}

const SCROLLBAR_VERTICAL_INSET = 8;

const INITIAL_METRICS: ScrollMetrics = {
  canScroll: false,
  maxScroll: 0,
  scrollTop: 0,
  thumbHeight: 0,
  thumbTop: 0,
};

export function OverlayScrollArea({
  children,
  className = "",
  contentClassName = "",
  onScrollChange,
  resetKey,
  scrollbarLabel = "Scroll content",
  viewportClassName = "",
}: OverlayScrollAreaProps) {
  const id = useId();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<DragStart | null>(null);
  const [metrics, setMetrics] = useState(INITIAL_METRICS);

  const updateMetrics = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    const canScroll = maxScroll > 1;
    const trackHeight = Math.max(
      0,
      viewport.clientHeight - SCROLLBAR_VERTICAL_INSET * 2,
    );
    const thumbHeight = canScroll
      ? Math.min(
          trackHeight,
          Math.max(
            24,
            (trackHeight * viewport.clientHeight) / viewport.scrollHeight,
          ),
        )
      : trackHeight;
    const thumbTravel = Math.max(0, trackHeight - thumbHeight);
    const nextMetrics = {
      canScroll,
      maxScroll,
      scrollTop: viewport.scrollTop,
      thumbHeight,
      thumbTop: maxScroll > 0 ? (viewport.scrollTop / maxScroll) * thumbTravel : 0,
    };

    setMetrics((current) =>
      current.canScroll === nextMetrics.canScroll &&
      current.maxScroll === nextMetrics.maxScroll &&
      current.scrollTop === nextMetrics.scrollTop &&
      current.thumbHeight === nextMetrics.thumbHeight &&
      current.thumbTop === nextMetrics.thumbTop
        ? current
        : nextMetrics,
    );
  }, []);

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    updateMetrics();
    onScrollChange?.(event.currentTarget.scrollTop);
  }

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const observer = new ResizeObserver(updateMetrics);
    observer.observe(viewport);
    observer.observe(content);
    updateMetrics();

    return () => observer.disconnect();
  }, [updateMetrics]);

  useEffect(() => {
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
  }, [resetKey]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const viewport = viewportRef.current;
    const thumbTravel = viewport
      ? viewport.clientHeight -
        SCROLLBAR_VERTICAL_INSET * 2 -
        metrics.thumbHeight
      : 0;
    if (event.button !== 0 || !viewport || thumbTravel <= 0) return;

    event.preventDefault();
    dragStartRef.current = {
      maxScroll: metrics.maxScroll,
      pointerId: event.pointerId,
      scrollTop: viewport.scrollTop,
      thumbTravel,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const dragStart = dragStartRef.current;
    const viewport = viewportRef.current;
    if (!dragStart || !viewport || dragStart.pointerId !== event.pointerId) return;

    viewport.scrollTop =
      dragStart.scrollTop +
      ((event.clientY - dragStart.y) * dragStart.maxScroll) / dragStart.thumbTravel;
  }

  function handlePointerUp() {
    dragStartRef.current = null;
  }

  function handleScrollbarKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const pageStep = viewport.clientHeight * 0.9;
    const keySteps: Record<string, number> = {
      ArrowDown: 40,
      ArrowUp: -40,
      PageDown: pageStep,
      PageUp: -pageStep,
    };

    if (event.key in keySteps) {
      event.preventDefault();
      viewport.scrollTop += keySteps[event.key];
    } else if (event.key === "Home") {
      event.preventDefault();
      viewport.scrollTop = 0;
    } else if (event.key === "End") {
      event.preventDefault();
      viewport.scrollTop = metrics.maxScroll;
    }
  }

  return (
    <div className={`relative min-w-0 ${className}`}>
      <div
        id={id}
        ref={viewportRef}
        tabIndex={0}
        onScroll={handleScroll}
        className={`overlay-scroll-viewport min-h-0 min-w-0 overflow-x-hidden overflow-y-auto ${viewportClassName}`}
      >
        <div ref={contentRef} className={`min-w-0 ${contentClassName}`}>
          {children}
        </div>
      </div>

      {metrics.canScroll && (
        <div
          aria-label={scrollbarLabel}
          aria-controls={id}
          aria-orientation="vertical"
          aria-valuemax={Math.ceil(metrics.maxScroll)}
          aria-valuemin={0}
          aria-valuenow={Math.round(metrics.scrollTop)}
          onKeyDown={handleScrollbarKeyDown}
          role="scrollbar"
          tabIndex={0}
          className="group pointer-events-none absolute inset-y-2 right-1 z-10 flex w-2 justify-center"
        >
          <div
            aria-hidden="true"
            onLostPointerCapture={handlePointerUp}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="pointer-events-auto absolute left-0 top-0 flex w-full touch-none cursor-grab justify-center active:cursor-grabbing"
            style={{
              height: `${metrics.thumbHeight}px`,
              transform: `translateY(${metrics.thumbTop}px)`,
            }}
          >
            <span className="w-px bg-muted/70 transition-colors group-hover:bg-accent group-focus-visible:bg-accent group-active:bg-accent" />
          </div>
        </div>
      )}
    </div>
  );
}
