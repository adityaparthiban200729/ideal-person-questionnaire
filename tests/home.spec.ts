import { test, expect } from "@playwright/test";
test("home renders and quiz starts", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /The person/ })).toBeVisible();
  await page.getByRole("button", { name: "Sketch her" }).click();
  await expect(page.getByText("Question 1 of 39")).toBeVisible();
});
