"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { completeTourAction } from "@/app/(app)/tour-actions";
import { Button } from "@/components/ui/button";
import type { TourStep } from "@/lib/tour";

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 6;
const CARD_W = 320;

function findTarget(selector?: string) {
  if (!selector) return null;
  // Ambil elemen pertama yang benar-benar tampil (mis. sidebar desktop, bukan menu mobile yang tersembunyi).
  return [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.getClientRects().length > 0) ?? null;
}

/** Tur singkat saat pertama masuk. Bisa dilewati; status selesai disimpan per user. */
export function Tour({ steps }: { steps: TourStep[] }) {
  const [open, setOpen] = useState(true);
  const [index, setIndex] = useState(0);
  // Posisi target disimpan bersama nomor langkahnya; langkah tanpa target (atau belum diukur) tampil di tengah.
  const [measured, setMeasured] = useState<{ index: number; rect: Rect } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const step = steps[index];
  const last = index === steps.length - 1;
  const rect = measured?.index === index ? measured.rect : null;

  const finish = useCallback(() => {
    setOpen(false);
    void completeTourAction();
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const el = findTarget(step?.target);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "instant" });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setMeasured({ index, rect: { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } });
    };
    const frame = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, step, index]);

  useEffect(() => {
    if (!open) return;
    cardRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, finish]);

  if (!open || !step) return null;

  // Kartu di kanan target bila muat, kalau tidak di bawahnya; tanpa target di tengah layar.
  let cardStyle: React.CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const right = rect.left + rect.width + 12;
    cardStyle =
      right + CARD_W < vw
        ? { left: right, top: Math.min(Math.max(rect.top, 12), vh - 220) }
        : { left: Math.min(Math.max(rect.left, 12), vw - CARD_W - 12), top: Math.min(rect.top + rect.height + 12, vh - 220) };
  }

  return (
    <div className="fixed inset-0 z-[60]" role="presentation">
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-lg ring-2 ring-highlight transition-all duration-200"
          style={{ ...rect, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.55)" }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-black/55" />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        tabIndex={-1}
        className="fixed grid w-[min(20rem,calc(100vw-1.5rem))] gap-3 rounded-xl border bg-popover p-4 text-popover-foreground shadow-xl outline-none"
        style={cardStyle}
      >
        <div className="flex items-start gap-2">
          <h2 id="tour-title" className="flex-1 font-semibold">
            {step.title}
          </h2>
          <button type="button" onClick={finish} aria-label="Tutup tur" className="-m-1 rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <p id="tour-body" className="text-sm text-muted-foreground">
          {step.body}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground tabular-nums">
            {index + 1} dari {steps.length}
          </span>
          <div className="ml-auto flex gap-2">
            {index === 0 ? (
              <Button variant="ghost" size="sm" onClick={finish}>
                Lewati
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setIndex(index - 1)}>
                Kembali
              </Button>
            )}
            <Button size="sm" onClick={() => (last ? finish() : setIndex(index + 1))}>
              {last ? "Selesai" : "Lanjut"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
