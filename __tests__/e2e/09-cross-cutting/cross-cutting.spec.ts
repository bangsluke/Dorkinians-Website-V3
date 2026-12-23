import { test, expect } from "@playwright/test";
import { navigateToMainPage, waitForPageLoad, setupPlayerStatsPage } from "../utils/testHelpers";

// Light smoke across main shells, plus the Player Stats share cards on desktop and mobile.
test.describe("Cross-Cutting Tests", () => {
	test("9.1. home loads without crashing", async ({ page }) => {
		await navigateToMainPage(page, "home");
		await waitForPageLoad(page);
		await expect(page.locator("body")).toBeVisible();
	});

	test("9.2. player stats can be shared as a picture", async ({ page }) => {
		// Headless browsers have no share sheet, so record what the page hands to it
		await page.addInitScript(() => {
			const shared: string[] = [];
			(window as unknown as { shared: string[] }).shared = shared;
			Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
			Object.defineProperty(navigator, "share", {
				configurable: true,
				value: async (data: ShareData) => {
					shared.push(data.files?.[0]?.type ?? "no file");
				},
			});
		});
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		await page.getByTestId("share-stats-button").click();

		const dialog = page.getByTestId("share-stats-dialog");
		for (const card of ["Key performance", "Season by season", "Recent form"]) {
			await dialog.getByRole("button", { name: card }).click();
			const preview = page.getByTestId("share-stats-preview");
			await expect(preview).toBeVisible({ timeout: 30000 });
			await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1080);
		}

		await page.getByTestId("share-stats-share").click();
		await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual(["image/png"]);
		await page.keyboard.press("Escape");
		await expect(dialog).toHaveCount(0);
	});

});
