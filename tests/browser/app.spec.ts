import { expect, test } from "@playwright/test";

test("the app is served under /lumos/ with all its files", async ({ page }) => {
  const failures: string[] = [];
  page.on("response", (response) => {
    if (!response.ok()) failures.push(response.url());
  });
  await page.goto("./");
  expect(new URL(page.url()).pathname).toBe("/lumos/");
  await expect(page.getByRole("heading", { name: "Lumos" })).toBeVisible();
  expect(failures).toEqual([]);
});
