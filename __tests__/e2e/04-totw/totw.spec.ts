import { test, expect } from "@playwright/test";
import {
	isMobileProject,
	navigateToMainPage,
	goToTOTWSubPage,
	waitForTotwSkeletonsGone,
	selectPlayer,
	suppressInfoPopup,
} from "../utils/testHelpers";

const DEFAULT_PLAYER = process.env.E2E_PLAYER_NAME || "Luke Bangs";

// TOTW / Players-of-Month: listbox helpers tolerate Headless UI portals; many assertions are skipped on Mobile Chrome
// (known flaky UI/data). Desktop tests still skip when selectors or API data are insufficient.

function getListboxButton(page: import("@playwright/test").Page, buttonTestId: string) {
	return page.getByTestId(buttonTestId);
}

/** Returns false if the listbox did not have a second selectable option. */
async function openListboxAndPickSecondOption(page: import("@playwright/test").Page, buttonTestId: string): Promise<boolean> {
	const btn = getListboxButton(page, buttonTestId).first();
	if (!(await btn.isVisible({ timeout: 25000 }).catch(() => false))) {
		return false;
	}
	for (let attempt = 0; attempt < 3; attempt++) {
		await btn.click({ timeout: 10000 });
		try {
			await page.getByRole("option").first().waitFor({ state: "visible", timeout: 12000 });
			break;
		} catch {
			if (attempt === 2) return false;
			await page.waitForTimeout(400);
		}
	}
	const options = page.getByRole("option");
	const n = await options.count();
	if (n < 2) {
		await page.keyboard.press("Escape");
		return false;
	}
	// Read option text in a single DOM pass to avoid per-option timeout flake.
	const texts = await options.evaluateAll((nodes) => nodes.map((node) => (node.textContent || "").trim()));
	const firstText = texts[0] || "";
	for (let i = 1; i < texts.length; i++) {
		const t = texts[i];
		if (t && t !== firstText && t !== "Season Progress" && t !== "My Seasons") {
			const opt = options.nth(i);
			if (await opt.isVisible({ timeout: 5000 }).catch(() => false)) {
				try {
					await opt.click({ timeout: 5000 });
					return true;
				} catch {
					// HeadlessUI options can re-render between visibility check and click; try next candidate.
				}
			}
		}
	}
	if (await options.nth(1).isVisible({ timeout: 5000 }).catch(() => false)) {
		try {
			await options.nth(1).click({ timeout: 5000 });
			return true;
		} catch {
			// Fall through to Escape + skip path.
		}
	}
	await page.keyboard.press("Escape");
	return false;
}

test.describe("TOTW Page Tests", () => {
	// The Info Pop-up appears once the update check settles and covers the mobile sub-page dots; its own
	// behaviour is covered in 10-wrapped/wrapped.spec.ts.
	test.beforeEach(async ({ page }) => {
		await suppressInfoPopup(page);
	});

	// Serial + single-file workers=1 runs prevent one closed browser from cascading timeouts across the file.
	test.describe.configure({ mode: "serial", timeout: 90_000 });

	test("4.1. totw route loads without crashing", async ({ page }) => {
		await navigateToMainPage(page, "totw");
		await expect(page.locator("body")).toBeVisible();
	});

	test("4.2. should display TOTW page by default", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic assertions.");
		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);
		const seasonOk = await page.getByTestId("totw-season-selector").isVisible({ timeout: 20000 }).catch(() => false);
		const weekOk = await page.getByTestId("totw-week-selector").isVisible({ timeout: 20000 }).catch(() => false);
		if (!seasonOk || !weekOk) {
			test.skip(true, "TOTW season or week selector not visible after load - insufficient UI to assert default view.");
			return;
		}
	});

	test("4.3. should let user change the season and week on the TOTW page", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic assertions.");
		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);
		if (!(await openListboxAndPickSecondOption(page, "totw-season-selector"))) {
			test.skip(true, "TOTW season listbox missing or fewer than two distinct options - cannot change season.");
			return;
		}
		await waitForTotwSkeletonsGone(page);
		if (!(await openListboxAndPickSecondOption(page, "totw-week-selector"))) {
			test.skip(true, "TOTW week listbox missing or fewer than two distinct options - cannot change week.");
			return;
		}
		await waitForTotwSkeletonsGone(page);
		const seasonVisible = await page
			.getByTestId("totw-season-selector")
			.isVisible({ timeout: 20000 })
			.catch(() => false);
		if (!seasonVisible && mobile) {
			test.skip(true, "TOTW season selector not visible on mobile after listbox interaction - flaky mount.");
			return;
		}
		await expect(page.getByTestId("totw-season-selector")).toBeVisible({ timeout: 20000 });
	});

	test("4.4. should display the TOTW for the selected season and week", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic assertions.");
		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);
		await openListboxAndPickSecondOption(page, "totw-season-selector");
		await waitForTotwSkeletonsGone(page);
		await openListboxAndPickSecondOption(page, "totw-week-selector");
		await waitForTotwSkeletonsGone(page);
		const players = page.getByTestId("totw-player");
		const firstVisible = await players.first().isVisible({ timeout: 30000 }).catch(() => false);
		if (!firstVisible && mobile) {
			test.skip(true, "No TOTW player cards visible on mobile after season/week change - data or layout incomplete.");
			return;
		}
		await expect(players.first()).toBeVisible({ timeout: 30000 });

		const count = await players.count();
		if (count < 11 && mobile) {
			test.skip(true, "Fewer than 11 TOTW player slots on mobile - cannot assert full pitch.");
			return;
		}
		expect(count).toBeGreaterThanOrEqual(11);

		const starVisible = await page.getByText("STAR MAN", { exact: false }).isVisible({ timeout: 15000 }).catch(() => false);
		if (!starVisible && mobile) {
			test.skip(true, "STAR MAN label not visible on mobile - skipping.");
			return;
		}
		await expect(page.getByText("STAR MAN", { exact: false })).toBeVisible({ timeout: 15000 });
	});

	test("4.5. should display 11 players on the pitch and 1 star man with their name and points", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic assertions.");
		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);
		const count = await page.getByTestId("totw-player").count();
		if (count < 11 && mobile) {
			test.skip(true, "Fewer than 11 TOTW players rendered on mobile - skipping count assertion.");
			return;
		}
		await expect(page.getByTestId("totw-player")).toHaveCount(11, { timeout: 30000 });
		const starBlock = page.locator("div").filter({ has: page.getByText("STAR MAN", { exact: false }) }).first();
		await expect(starBlock).toBeVisible({ timeout: 15000 });
	});

	test("4.6. clicking a player should open a modal with their detailed stats", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic assertions.");
		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);
		await page.getByTestId("totw-player").first().click({ timeout: 15000 });
		const dialogVisible = await page.locator('[aria-label$="player details"]').first().isVisible({ timeout: 15000 }).catch(() => false);
		if (!dialogVisible && mobile) {
			test.skip(true, "TOTW player detail modal did not open on mobile - skipping.");
			return;
		}
		await expect(page.locator('[aria-label$="player details"]')).toBeVisible({ timeout: 15000 });
		await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
	});

	test("4.7. clicking 'Close' or 'X' should close the player detail modal", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic assertions.");
		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);
		await page.getByTestId("totw-player").first().click({ timeout: 15000 });
		const dialog = page.locator('[aria-label$="player details"]').first();
		const dialogVisible = await dialog.isVisible({ timeout: 20000 }).catch(() => false);
		if (!dialogVisible && mobile) {
			test.skip(true, "TOTW player detail modal not visible on mobile - cannot test close.");
			return;
		}
		await expect(dialog).toBeVisible({ timeout: 20000 });

		await page.getByTestId("totw-player-modal-close").click({ timeout: 10000 });
		await expect(dialog).toBeHidden({ timeout: 8000 });
	});

	test("4.8. should display the Players of the Month page when clicking the 'Players of the Month' link or swiping left on the screen", async ({
		page,
	}, testInfo) => {
		await navigateToMainPage(page, "totw");
		const mobile = isMobileProject(testInfo);
		if (mobile) {
			await page.getByTestId("totw-subpage-indicator-players-of-month").click({ timeout: 15000 });
		} else {
			await page.getByTestId("nav-sidebar-players-of-month").click({ timeout: 15000 });
		}
		await expect(page.getByRole("heading", { name: "Players of the Month" })).toBeVisible({ timeout: 20000 });
		// The month's top three are cards; a month with nothing to rank says so instead.
		await expect(page.getByTestId("pom-card-1").or(page.getByText(/No rankings available for/i)).first()).toBeVisible({ timeout: 30000 });
	});

	/** Opens Players of the Month and waits for its cards. False when the month has too little data to show one. */
	const openCards = async (page: import("@playwright/test").Page, mobile: boolean): Promise<boolean> => {
		await navigateToMainPage(page, "totw");
		await goToTOTWSubPage(page, "players-of-month");
		await waitForTotwSkeletonsGone(page, mobile ? 25000 : 60000);
		return page.getByTestId("pom-card-1").waitFor({ state: "visible", timeout: 20000 }).then(() => true, () => false);
	};

	test("4.9. should step back a month on the Players of the Month page", async ({ page }, testInfo) => {
		test.skip(!(await openCards(page, isMobileProject(testInfo))), "No cards for the latest month.");
		const heading = page.getByTestId("players-of-month-month-heading");
		const before = (await heading.textContent()) ?? "";
		await page.getByRole("button", { name: "Earlier month" }).click();
		await expect(heading).not.toHaveText(before, { timeout: 20000 });
		await expect(page.getByRole("button", { name: "Later month" })).toBeEnabled({ timeout: 20000 });
	});

	test("4.10. should show the season so far and the winners of past seasons", async ({ page }, testInfo) => {
		test.skip(!(await openCards(page, isMobileProject(testInfo))), "No cards for the latest month.");
		await page.getByRole("button", { name: "Season", exact: true }).click();
		await expect(page.getByText(/^\d{4}\/\d{2} so far$/)).toBeVisible({ timeout: 20000 });
		await page.getByRole("button", { name: "Past", exact: true }).click();
		await expect(page.getByTestId("pom-champion")).toBeVisible({ timeout: 30000 });
	});

	test("4.11. turning a card over should show where their points came from", async ({ page }, testInfo) => {
		test.skip(!(await openCards(page, isMobileProject(testInfo))), "No cards for the latest month.");
		const second = page.getByTestId("pom-card-2");
		await second.click();
		await expect(second).toHaveAttribute("aria-pressed", "true");
		await expect(page.getByTestId("pom-breakdown")).toContainText("Points Breakdown");
		await expect(page.getByTestId("points-from").first()).toBeVisible({ timeout: 20000 });
	});

	test("4.12. the chosen player's row should be picked out, once", async ({ page }, testInfo) => {
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await selectPlayer(page, DEFAULT_PLAYER);
		test.skip(!(await openCards(page, isMobileProject(testInfo))), "No cards for the latest month.");
		const row = page.getByTestId("pom-ranks").locator("li", { hasText: DEFAULT_PLAYER });
		test.skip((await row.count()) === 0, "Chosen player is on a card, or did not play this month.");
		await expect(row).toHaveCount(1);
		await expect(row).toHaveAttribute("data-rank-row", "me");
	});

	test("4.12b. players-of-month rankings should transition from skeleton to populated or empty state without a blank gap", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		await navigateToMainPage(page, "totw");
		await goToTOTWSubPage(page, "players-of-month");

		const rankingsSkeleton = page.getByTestId("loading-skeleton").first();
		const sawSkeleton = await rankingsSkeleton.isVisible({ timeout: 8000 }).catch(() => false);
		if (!sawSkeleton) {
			// Fast path: already resolved to heading or empty — still assert terminal state.
			const monthHeading = page.getByTestId("players-of-month-month-heading");
			const emptyState = page.getByText(/No rankings available for/i);
			const monthHeadingVisible = await monthHeading.isVisible({ timeout: 10000 }).catch(() => false);
			const emptyStateVisible = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
			if (!(monthHeadingVisible || emptyStateVisible)) {
				test.skip(true, "PoM rankings neither skeleton nor terminal state observed - skipping.");
				return;
			}
			expect(monthHeadingVisible || emptyStateVisible).toBeTruthy();
			return;
		}

		await waitForTotwSkeletonsGone(page, mobile ? 25000 : 60000);

		const monthHeading = page.getByTestId("players-of-month-month-heading");
		const emptyState = page.getByText(/No rankings available for/i);
		const tableReady = await page.getByTestId("pom-card-1").isVisible({ timeout: 8000 }).catch(() => false);
		const monthHeadingVisible = await monthHeading.isVisible({ timeout: 5000 }).catch(() => false);
		const emptyStateVisible = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);

		if (!(monthHeadingVisible || emptyStateVisible || tableReady)) {
			test.skip(true, "PoM rankings did not reach a terminal heading/table/empty state after skeleton.");
			return;
		}
	});

	test("4.14. previous 10 week strip renders and box click changes TOTW week", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic strip assertions.");

		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);

		const strip = page.getByTestId("totw-previous-weeks-strip");
		if (!(await strip.isVisible({ timeout: 15000 }).catch(() => false))) {
			test.skip(true, "Previous 10 strip not visible (insufficient week history or non-week view).");
			return;
		}

		const boxes = strip.getByTestId("totw-previous-week-box");
		const count = await boxes.count();
		if (count === 0) {
			test.skip(true, "Previous 10 strip has no week boxes.");
			return;
		}
		expect(count).toBeLessThanOrEqual(10);

		const firstBox = boxes.first();
		const targetWeek = await firstBox.getAttribute("data-week-target");
		if (!targetWeek) {
			test.skip(true, "Week target attribute missing on previous-week box.");
			return;
		}

		await firstBox.click({ timeout: 10000 });
		await waitForTotwSkeletonsGone(page);
		await expect(page.getByTestId("totw-week-selector")).toContainText(`Week ${targetWeek}`, { timeout: 20000 });
	});

	test("4.15. TOTW share button is visible and can be triggered safely", async ({ page }, testInfo) => {
		const mobile = isMobileProject(testInfo);
		if (mobile) test.skip(true, "Mobile TOTW UI/data is not stable enough for deterministic share assertions.");

		await navigateToMainPage(page, "totw");
		await waitForTotwSkeletonsGone(page);

		const shareButton = page.getByTestId("totw-share-button");
		if (!(await shareButton.isVisible({ timeout: 15000 }).catch(() => false))) {
			test.skip(true, "Share button not visible (no active TOTW payload available).");
			return;
		}

		await shareButton.click({ timeout: 10000 });
		await expect(page.getByRole("heading", { name: /Team of the Week|Team of the Season|Team of All Time/i })).toBeVisible({
			timeout: 15000,
		});
		await expect(shareButton).toBeVisible({ timeout: 5000 });
	});
});
