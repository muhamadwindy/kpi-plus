/**
 * Ambil screenshot asli untuk beranda: `npx tsx e2e/capture-screens.ts`.
 * Butuh server jalan (E2E_BASE_URL, default http://localhost:3100) dan sesi di e2e/.auth dari `npm run e2e`.
 */
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const OUT = "public/screens";

type Shot = { name: string; role: string; open: (page: Page) => Promise<void> };

async function openFirst(page: Page, list: string, linkPattern: RegExp) {
  await page.goto(`${BASE}${list}`);
  await page.waitForLoadState("networkidle");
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

const browser = await chromium.launch();
for (const theme of ["light", "dark"] as const) {
  for (const shot of SHOTS) {
    const context = await browser.newContext({
      storageState: `e2e/.auth/${shot.role}.json`,
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1.5,
    });
    await context.addInitScript((t) => localStorage.setItem("theme", t), theme);
    const page = await context.newPage();
    await shot.open(page);
    await page.waitForLoadState("networkidle");
    // Tur dan animasi tidak ikut terfoto.
    await page.addStyleTag({ content: "[data-tour-overlay],[role=dialog]{display:none!important} *{animation:none!important;transition:none!important}" });
    await page.screenshot({ path: `${OUT}/${shot.name}-${theme}.jpg`, type: "jpeg", quality: 80 });
    await context.close();
  }
}
await browser.close();
