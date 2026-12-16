/**
 * Ambil screenshot untuk beranda: `npx tsx e2e/capture-screens.mts`.
 * Butuh server jalan (E2E_BASE_URL, default http://localhost:3100) dan sesi di e2e/.auth dari `npm run e2e`.
 *
 * Hanya area konten yang diambil (tanpa sidebar menu dan top bar), dan watermark ikut tertanam di file,
 * supaya gambar tidak membuka struktur menu dan tetap bertanda saat disimpan orang lain.
 */
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const OUT = "public/screens";
const CLIP = { width: 1000, height: 640 };

type Shot = { name: string; role: string; open: (page: Page) => Promise<void> };

async function openFirst(page: Page, list: string, linkPattern: RegExp) {
  await page.goto(`${BASE}${list}`);
  await page.locator(`main a[href^="${list}/"]`).first().waitFor({ timeout: 30_000 });
  const href = await page.locator("main a").evaluateAll(
    (as, src) => as.map((a) => a.getAttribute("href") ?? "").find((h) => new RegExp(src).test(h)),
    linkPattern.source,
  );
  if (!href) throw new Error(`Tidak ada link ${linkPattern} di ${list}`);
  await page.goto(`${BASE}${href}`);
}

const SHOTS: Shot[] = [
  { name: "dashboard", role: "admin", open: (p) => p.goto(`${BASE}/dashboard`).then(() => undefined) },
  { name: "sheet", role: "pegawai", open: (p) => openFirst(p, "/sheets", /^\/sheets\/\d+/) },
  { name: "approval", role: "atasan1", open: (p) => openFirst(p, "/approvals", /^\/approvals\/\d+/) },
];

const WATERMARK_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="230"><text x="10" y="135" transform="rotate(-24 230 115)" font-family="sans-serif" font-size="17" font-weight="600" fill="#808080">© Muhamad Windy Sulistiyo · KPI Plus · data fiktif</text></svg>`,
);
const PAGE_CSS = `
  [role=dialog]{display:none!important}
  *{animation:none!important;transition:none!important}
  body::after{content:"";position:fixed;inset:0;z-index:2147483647;pointer-events:none;opacity:.22;
    background-image:url("data:image/svg+xml,${WATERMARK_SVG}");background-repeat:repeat}
`;

const browser = await chromium.launch();
for (const theme of ["light", "dark"] as const) {
  for (const shot of SHOTS) {
    const context = await browser.newContext({
      storageState: `e2e/.auth/${shot.role}.json`,
      viewport: { width: 1280, height: 1000 },
      deviceScaleFactor: 1.5,
    });
    await context.addInitScript((t) => localStorage.setItem("theme", t), theme);
    const page = await context.newPage();
    await shot.open(page);
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({ content: PAGE_CSS });
    const box = await page.locator("main").boundingBox();
    if (!box) throw new Error(`main tidak ditemukan di ${shot.name}`);
    await page.screenshot({
      path: `${OUT}/${shot.name}-wm-${theme}.jpg`,
      type: "jpeg",
      quality: 80,
      clip: { x: box.x + 8, y: box.y, ...CLIP },
    });
    await context.close();
  }
}
await browser.close();
