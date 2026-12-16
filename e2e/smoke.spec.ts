import { expect, test } from "@playwright/test";
import { DEMO_ACCOUNTS } from "../src/lib/demo";

test("landing dan halaman masuk tampil", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/KPI/);
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /Administrator/ })).toBeVisible();
});

test("akun demo di landing mengisi email di halaman masuk", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Dewi Lestari/ }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Email")).toHaveValue("dewi.lestari@banksulistiyo.id");
  await expect(page.getByLabel("Password")).toHaveValue("");
});

test("halaman terlindungi mengarah ke login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

for (const account of DEMO_ACCOUNTS) {
  test.describe(account.role, () => {
    test.use({ storageState: `e2e/.auth/${account.key}.json` });

    test("bisa membuka setiap menu", async ({ page }) => {
      await page.goto("/dashboard");
      const links = page.getByRole("navigation", { name: "Navigasi utama" }).locator("a[href^='/']");
      await expect(links.first()).toBeVisible({ timeout: 30_000 });
      const hrefs = await links.evaluateAll((els) => [...new Set(els.map((a) => a.getAttribute("href")!))]);
      expect(hrefs.length).toBeGreaterThan(0);

      for (const href of hrefs) {
        const res = await page.goto(href);
        expect(res?.status(), href).toBeLessThan(400);
        await expect(page.locator("main")).not.toContainText("Application error");
      }
    });
  });
}
