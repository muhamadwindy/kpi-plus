import { expect, test as setup } from "@playwright/test";
import { DEMO_ACCOUNTS } from "../src/lib/demo";

const password = process.env.E2E_DEMO_PASSWORD;

// Login demo dibatasi 5 kali per 15 menit per IP, jadi tiap peran cukup login sekali di sini.
for (const account of DEMO_ACCOUNTS) {
  setup(`login demo ${account.role}`, async ({ page }) => {
    if (!password) throw new Error("Set E2E_DEMO_PASSWORD dulu.");
    await page.goto("/login");
    await page.getByRole("button", { name: new RegExp(account.name) }).click();
    await expect(page.getByLabel("Email")).toHaveValue(account.email);
    await expect(page.getByLabel("Password")).toBeFocused();
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });
    await expect(page.locator("header")).toContainText(account.name.split(" ")[0]);
    await page.context().storageState({ path: `e2e/.auth/${account.key}.json` });
  });
}
