"use client";

import { useEffect } from "react";
import { celebrateOnce } from "@/lib/celebrate";

/** Confetti sekali per `id`, mis. saat pegawai pertama kali melihat lembarnya selesai. */
export function CelebrateOnMount({ id }: { id: string }) {
  useEffect(() => celebrateOnce(id), [id]);
  return null;
}
