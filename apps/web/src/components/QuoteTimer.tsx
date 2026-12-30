"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Whole seconds left on a quote, never below zero. Display only (R15: the quote's expiry is enforced onchain). */
export function secondsLeft(expiresAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000)); // r1-ok: seconds on a countdown, not an amount
}

/**
 * "Price held for 0:12" with a ring that empties (brand.md §9.1 Quote timer). The seconds are text, so the ring is
 * never the only signal. Calls `onExpire` once at zero; the screen then fetches a new quote (R16).
 * `nowMs` freezes the clock for the gallery and tests.
 */
export function QuoteTimer({
  expiresAtMs,
  totalMs = 30_000,
  onExpire,
  nowMs,
}: {
  expiresAtMs: number;
  totalMs?: number;
  onExpire?: () => void;
  nowMs?: number | undefined;
}) {
  const [now, setNow] = useState(() => nowMs ?? Date.now());
  const ring = useRef<HTMLSpanElement>(null);
  const firedFor = useRef<number | null>(null);
  const left = secondsLeft(expiresAtMs, nowMs ?? now);

  useEffect(() => {
    if (nowMs !== undefined) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [nowMs]);

  useEffect(() => {
    if (left === 0 && firedFor.current !== expiresAtMs) {
      firedFor.current = expiresAtMs;
      onExpire?.();
    }
  }, [left, expiresAtMs, onExpire]);

  // The ring's fill is a CSS variable set through the CSSOM, because the CSP forbids style attributes.
  useIsoLayoutEffect(() => {
    ring.current?.style.setProperty("--p", String(Math.min(1, (left * 1000) / totalMs)));
  }, [left, totalMs]);

  return (
    <b className="timer" role="timer" aria-label={`Price held for ${left} ${left === 1 ? "second" : "seconds"}`}>
      <span className="ring" ref={ring} aria-hidden="true" />
      <span aria-hidden="true">0:{String(left).padStart(2, "0")}</span>
    </b>
  );
}
