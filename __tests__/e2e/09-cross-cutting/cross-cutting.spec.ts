import { test, expect } from "@playwright/test";
import { navigateToMainPage, waitForPageLoad, setupPlayerStatsPage } from "../utils/testHelpers";
import { getPlayerProfileHref } from "../../../lib/profile/slug";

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

	test("9.3. stats can be shared from the stats menu", async ({ page }) => {
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		await page.locator('[data-testid="header-menu"]:visible, [data-testid="nav-sidebar-menu"]:visible').first().click();
		await page.getByTestId("share-stats-button-menu").click();
		await expect(page.getByRole("heading", { name: "Stats Navigation" })).toHaveCount(0);
		await expect(page.getByTestId("share-stats-preview")).toBeVisible({ timeout: 30000 });
	});

	test("9.4. stats can be shared from the profile page", async ({ page }) => {
		await page.goto(getPlayerProfileHref(process.env.E2E_PLAYER_NAME || "Luke Bangs"), { waitUntil: "domcontentloaded" });
		await page.getByTestId("share-stats-button").click({ timeout: 30000 });
		await expect(page.getByTestId("share-stats-preview")).toBeVisible({ timeout: 30000 });
	});

	test("9.5. every other share card draws a picture", async ({ page }) => {
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		await page.getByTestId("share-stats-button").click();
		const dialog = page.getByTestId("share-stats-dialog");
		const preview = page.getByTestId("share-stats-preview");
		await expect(preview).toBeVisible({ timeout: 30000 });

		for (const card of ["Honours", "Badges", "Best partnerships", "Best streaks", "Favourite opponents", "Team by team", "Single match", "Player comparison"]) {
			const drawn = page.waitForResponse((response) => response.url().includes("/api/share/"), { timeout: 30000 });
			await dialog.getByRole("button", { name: card }).click();
			if (card === "Player comparison") {
				await expect(dialog.getByText("Choose a player to compare with.")).toBeVisible();
				const players = page.getByTestId("share-stats-second-player");
				await expect(players).toBeEnabled({ timeout: 30000 });
				await players.selectOption({ index: 1 });
			}
			expect((await drawn).status(), card).toBe(200);
			await expect(preview, card).toBeVisible();
		}
	});

	test("9.6. an older game can be chosen for the single match card", async ({ page }) => {
		const drawn = new Map<string, number>();
		page.on("response", (response) => {
			const fixture = new URL(response.url()).searchParams.get("fixture");
			if (fixture) drawn.set(fixture, response.status());
		});
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		await page.getByTestId("share-stats-button").click();
		await page.getByTestId("share-stats-dialog").getByRole("button", { name: "Single match" }).click();
		const game = page.getByTestId("share-stats-game");
		await expect(game).toBeEnabled({ timeout: 30000 });
		const latest = await game.inputValue();
		await page.getByTestId("share-stats-season").selectOption({ index: 1 });
		await expect.poll(() => game.inputValue(), { timeout: 30000 }).not.toBe(latest);
		await expect.poll(() => game.inputValue()).not.toBe("");
		const chosen = await game.inputValue();
		await expect.poll(() => drawn.get(chosen), { timeout: 30000 }).toBe(200);
		await expect(page.getByTestId("share-stats-preview")).toBeVisible({ timeout: 30000 });
	});
});
