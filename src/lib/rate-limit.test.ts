import { describe, expect, it } from "vitest";
import { limitMessage, memoryLimit } from "./rate-limit";

describe("rate limit (cadangan memori)", () => {
  it("login: percobaan ke-6 dalam 15 menit ditolak, lalu dibuka lagi setelah jendela lewat", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) expect(memoryLimit("login", "1.2.3.4|a@b.id", t0 + i).ok).toBe(true);
    const blocked = memoryLimit("login", "1.2.3.4|a@b.id", t0 + 10);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBe(900);
    expect(memoryLimit("login", "1.2.3.4|a@b.id", t0 + 15 * 60_000).ok).toBe(true);
  });

  it("kunci berbeda dihitung terpisah", () => {
    for (let i = 0; i < 5; i++) memoryLimit("login", "ip|x@b.id", 5);
    expect(memoryLimit("login", "ip|x@b.id", 6).ok).toBe(false);
    expect(memoryLimit("login", "ip|y@b.id", 6).ok).toBe(true);
  });

  it("pesan memakai detik atau menit", () => {
    expect(limitMessage(30)).toMatch(/30 detik/);
    expect(limitMessage(900)).toMatch(/15 menit/);
  });
});
