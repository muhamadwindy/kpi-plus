"use client";

/** Confetti ringan. Dilewati bila pengguna memilih mengurangi animasi. */
export async function celebrate() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  const colors = ["--brand", "--brand-accent"].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim());
  const base = { particleCount: 60, spread: 70, startVelocity: 40, ticks: 180, scalar: 0.9, disableForReducedMotion: true };
  // Warna CSS (oklch/hex) dipakai apa adanya bila hex; selain itu pakai bawaan confetti.
  const hex = colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const opts = hex.length ? { ...base, colors: [...hex, "#ffffff"] } : base;
  confetti({ ...opts, angle: 60, origin: { x: 0, y: 0.7 } });
  confetti({ ...opts, angle: 120, origin: { x: 1, y: 0.7 } });
}

/** Rayakan sekali saja per kunci (mis. per lembar), disimpan di localStorage. */
export function celebrateOnce(key: string) {
  const id = `celebrated:${key}`;
  try {
    if (localStorage.getItem(id)) return;
    localStorage.setItem(id, "1");
  } catch {
    // localStorage bisa diblokir; tetap rayakan.
  }
  void celebrate();
}
