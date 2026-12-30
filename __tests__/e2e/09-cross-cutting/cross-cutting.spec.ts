import { test, expect } from "@playwright/test";
import { clickStatsSubPage, navigateToMainPage, waitForPageLoad, setupPlayerStatsPage, suppressInfoPopup } from "../utils/testHelpers";
import { getPlayerProfileHref } from "../../../lib/profile/slug";

// Light smoke across main shells, plus the Player Stats share cards on desktop and mobile.
test.describe("Cross-Cutting Tests", () => {
	test.beforeEach(async ({ page }) => {
		await suppressInfoPopup(page);
	});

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
		for (const card of ["Season by season", "Recent form", "Key performance"]) {
			await page.getByTestId("share-stats-card").selectOption({ label: card });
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

	test("9.3b. the first tap on the stats menu opens it, even while its first-visit hint is showing", async ({ page }) => {
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		const menu = page.locator('[data-testid="header-menu"]:visible, [data-testid="nav-sidebar-menu"]:visible').first();
		// The button is tinted while the hint points at it.
		const hinting = await expect(menu).toHaveClass(/bg-dorkinians-yellow/, { timeout: 5000 }).then(() => true, () => false);
		test.skip(!hinting, "The hint had already gone.");
		// It pulses while hinting, so do not wait for it to keep still.
		await menu.click({ force: true });
		await expect(page.getByRole("heading", { name: "Stats Navigation" })).toBeVisible({ timeout: 10000 });
	});

	test("9.4. stats can be shared from the profile page", async ({ page }) => {
		await page.goto(getPlayerProfileHref(process.env.E2E_PLAYER_NAME || "Luke Bangs"), { waitUntil: "domcontentloaded" });
		await page.getByTestId("share-stats-button").click({ timeout: 30000 });
		await expect(page.getByTestId("share-stats-preview")).toBeVisible({ timeout: 30000 });
	});

	test("9.5. every other share card draws a picture", async ({ page }) => {
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		await page.getByTestId("share-stats-button").click();
		const preview = page.getByTestId("share-stats-preview");
		await expect(preview).toBeVisible({ timeout: 30000 });

		for (const card of ["Honours", "Badges", "Best partnerships", "Best streaks", "Favourite opponents", "Team by team", "Match stats"]) {
			const drawn = page.waitForResponse((response) => response.url().includes("/api/share/"), { timeout: 30000 });
			await page.getByTestId("share-stats-card").selectOption({ label: card });
			expect((await drawn).status(), card).toBe(200);
			await expect(preview, card).toBeVisible();
		}
	});

	test("9.6. any game can be chosen for the match card", async ({ page }) => {
		const drawn = new Map<string, number>();
		page.on("response", (response) => {
			const fixture = new URL(response.url()).searchParams.get("fixture");
			if (fixture) drawn.set(fixture, response.status());
		});
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		await page.getByTestId("share-stats-button").click();
		await page.getByTestId("share-stats-card").selectOption({ label: "Match stats" });
		const season = page.getByTestId("share-stats-season");
		await expect.poll(() => season.locator("option").count(), { timeout: 30000 }).toBeGreaterThan(1);
		await season.selectOption({ index: 1 });
		const game = page.getByTestId("share-stats-game");
		await expect.poll(() => game.inputValue(), { timeout: 30000 }).not.toBe("");
		const chosen = await game.inputValue();
		await expect.poll(() => drawn.get(chosen), { timeout: 30000 }).toBe(200);
		await expect(page.getByTestId("share-stats-preview")).toBeVisible({ timeout: 30000 });
	});

	test("9.7. two players' comparison can be shared from the comparison page", async ({ page }) => {
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		expect(await clickStatsSubPage(page, "comparison")).toBe(true);
		const share = page.getByTestId("share-comparison-button");
		await expect(page.getByTestId("versus-list")).toBeVisible({ timeout: 30000 });
		await expect(share).toHaveCount(0);

		await page.getByTestId("versus-search").fill("Oli Goddard");
		await page.getByTestId("versus-option").filter({ hasText: "Oli Goddard" }).click();
		const drawn = page.waitForResponse((response) => response.url().includes("/api/share/comparison"), { timeout: 60000 });
		await share.click({ timeout: 30000 });
		expect(new URL((await drawn).url()).searchParams.get("with")).toBe("Oli Goddard");
		await expect(page.getByTestId("share-stats-preview")).toBeVisible({ timeout: 30000 });
		await expect(page.getByTestId("share-stats-card")).toHaveCount(0);
	});

	test("9.10. filters can be changed from the share dialog", async ({ page }) => {
		await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
		expect(await clickStatsSubPage(page, "team-stats")).toBe(true);
		await page.getByTestId("share-team-stats-button").click({ timeout: 45000 });
		const preview = page.getByTestId("share-stats-preview");
		await expect(preview).toBeVisible({ timeout: 45000 });

		await page.getByTestId("share-stats-filters").click();
		const pane = page.getByTestId("filter-sidebar");
		await pane.getByRole("button", { name: "This Season" }).click();
		const drawn = page.waitForResponse((response) => response.url().includes("/api/share/"), { timeout: 45000 });
		await pane.getByRole("button", { name: "Apply Filters" }).click();
		const filters = JSON.parse(new URL((await drawn).url()).searchParams.get("filters") ?? "{}");
		expect(filters.timeRange.type).toBe("season");
		expect(filters.timeRange.seasons).toHaveLength(1);
		expect(filters.teams).toEqual([]);
		await expect(pane).toHaveCount(0);
		await expect(preview).toBeVisible();

		// Closing without applying leaves the graphic alone, and Escape in the pane doesn't close the dialog
		const requests: string[] = [];
		page.on("request", (request) => request.url().includes("/api/share/") && requests.push(request.url()));
		await page.getByTestId("share-stats-filters").click();
		await page.keyboard.press("Escape");
		await pane.getByRole("button", { name: "Last Season" }).click();
		await page.getByTestId("filter-sidebar-close").click();
		await page.getByRole("button", { name: "OK" }).click();
		await expect(pane).toHaveCount(0);
		await expect(preview).toBeVisible();
		expect(requests).toEqual([]);
	});

	for (const [number, kind, titles] of [
		["9.8", "team", ["Season summary", "Top 5 players", "Recent form", "Season by season", "Streaks", "Best season finish"]],
		["9.9", "club", ["Club in numbers", "Top 5 players", "Team v team", "Top partnerships", "Season by season", "Weekend round-up"]],
	] as const) {
		test(`${number}. every ${kind} share card draws a picture`, async ({ page }) => {
			test.setTimeout(180000);
			await setupPlayerStatsPage(page, process.env.E2E_PLAYER_NAME || "Luke Bangs");
			expect(await clickStatsSubPage(page, `${kind}-stats`)).toBe(true);
			await page.getByTestId(`share-${kind}-stats-button`).click({ timeout: 45000 });
			const preview = page.getByTestId("share-stats-preview");
			await expect(preview).toBeVisible({ timeout: 45000 });
			const card = page.getByTestId("share-stats-card");
			expect((await card.locator("option").allTextContents()).map((title) => title.trim())).toEqual(titles);

			for (const title of titles.slice(1)) {
				const drawn = page.waitForResponse((response) => response.url().includes(`/api/share/${kind}-`), { timeout: 45000 });
				await card.selectOption({ label: title });
				expect((await drawn).status(), title).toBe(200);
				await expect(preview, title).toBeVisible();
			}

			await card.selectOption({ label: "Top 5 players" });
			const ranked = page.waitForResponse((response) => response.url().includes("stat=goals"), { timeout: 45000 });
			await page.getByTestId("share-stats-ranking").selectOption({ label: "Goals" });
			expect((await ranked).status()).toBe(200);
			await expect(preview).toBeVisible();
		});
	}
});
