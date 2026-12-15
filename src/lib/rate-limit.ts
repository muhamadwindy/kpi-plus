import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/** Batas per target, sesuai SPEC bagian Keamanan. */
export const LIMITS = {
  login: { max: 5, window: "15 m" },
  forgotPassword: { max: 3, window: "1 h" },
  mutation: { max: 60, window: "1 m" },
  resetDemo: { max: 1, window: "5 m" },
} as const satisfies Record<string, { max: number; window: Duration }>;
export type LimitName = keyof typeof LIMITS;

export type LimitResult = { ok: boolean; retryAfter: number };

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

const upstash = redis
  ? Object.fromEntries(
      Object.entries(LIMITS).map(([name, l]) => [
        name,
        new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(l.max, l.window), prefix: `kpi:rl:${name}` }),
      ]),
    )
  : null;

function toMs(window: Duration) {
  const [n, unit] = window.split(" ") as [string, string];
  const mult = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit] ?? 1000;
  return Number(n) * mult;
}

// Cadangan untuk development tanpa Upstash: fixed window di memori proses.
const memory = new Map<string, { count: number; resetAt: number }>();

export function memoryLimit(name: LimitName, key: string, now = Date.now()): LimitResult {
  const { max, window } = LIMITS[name];
  const id = `${name}:${key}`;
  const entry = memory.get(id);
  if (!entry || entry.resetAt <= now) {
    memory.set(id, { count: 1, resetAt: now + toMs(window) });
    return { ok: true, retryAfter: 0 };
  }
  entry.count += 1;
  return entry.count <= max ? { ok: true, retryAfter: 0 } : { ok: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
}

/** Hitung satu percobaan untuk `key`. Bila Upstash gagal dihubungi, request tetap dilayani (fail-open). */
export async function rateLimit(name: LimitName, key: string): Promise<LimitResult> {
  if (!upstash) return memoryLimit(name, key);
  try {
    const r = await upstash[name].limit(key);
    return { ok: r.success, retryAfter: r.success ? 0 : Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
  } catch (err) {
    console.error("rateLimit", err);
    return { ok: true, retryAfter: 0 };
  }
}

export function limitMessage(retryAfter: number) {
  const minutes = Math.ceil(retryAfter / 60);
  return retryAfter < 60
    ? `Terlalu banyak percobaan. Coba lagi dalam ${retryAfter} detik.`
    : `Terlalu banyak percobaan. Coba lagi dalam ${minutes} menit.`;
}
