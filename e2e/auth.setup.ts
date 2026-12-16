import { expect, test as setup } from "@playwright/test";
import { DEMO_ACCOUNTS } from "../src/lib/demo";

// Login demo dibatasi 5 kali per 15 menit per IP, jadi tiap peran cukup login sekali di sini.
for (const account of DEMO_ACCOUNTS) {
  setup(`login demo ${account.role}`, async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: new RegExp(account.name) }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });
    await expect(page.locator("header")).toContainText(account.name.split(" ")[0]);
    await page.context().storageState({ path: `e2e/.auth/${account.key}.json` });
  });
}
