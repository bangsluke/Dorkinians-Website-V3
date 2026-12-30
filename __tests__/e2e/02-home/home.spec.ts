import { test, expect } from "@playwright/test";
import { isMobileProject, selectPlayer, submitChatbotQuery, waitForChatbot, suppressInfoPopup } from "../utils/testHelpers";

const DEFAULT_PLAYER = process.env.E2E_PLAYER_NAME || "Luke Bangs";

// Home: hero + player Listbox, then chatbot panel below once a player is chosen. selectPlayer may use localStorage fallback on flaky mobile dropdowns.
test.describe("Home Page Tests", () => {
	// The Info Pop-up appears once the update check settles and covers the mobile sub-page dots; its own
	// behaviour is covered in 10-wrapped/wrapped.spec.ts.
	test.beforeEach(async ({ page }) => {
		await suppressInfoPopup(page);
	});

	test("2.0. profile icon is hidden on home when no player is selected", async ({ page }, testInfo) => {
		await page.goto("/");
		const mobile = isMobileProject(testInfo);
		if (mobile) {
			await expect(page.getByTestId("header-profile")).toHaveCount(0);
		} else {
			await expect(page.getByTestId("nav-sidebar-profile")).toHaveCount(0);
		}
	});

	test("2.1. should display home page with player selection", async ({ page }) => {
		await page.goto("/");
		// Welcome strip at top of the landing column.
		await expect(page.getByTestId("home-welcome-heading")).toBeVisible({ timeout: 15000 });
		// The search box is there straight away.
		await expect(page.getByTestId("player-selection-input").or(page.getByRole("button", { name: /Choose a player/i }))).toBeVisible({
			timeout: 15000,
		});
	});

	test("2.2. should allow player selection", async ({ page }) => {
		await page.goto("/");
		// Opens dropdown, types name, picks option (or falls back to direct localStorage + reload on stubborn mobile).
		await selectPlayer(page, DEFAULT_PLAYER);
		// After selection the UI swaps to “edit player” affordance beside the chatbot header area.
		await expect(page.getByTestId("home-edit-player-button")).toBeVisible({ timeout: 20000 });
	});

	test("2.3. should display chatbot interface after player selection", async ({ page }) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		// Waits until edit control exists, then for the chat composer input (shorter timeout on mobile in helper).
		await waitForChatbot(page);
		await expect(page.getByTestId("chatbot-input")).toBeVisible({ timeout: 15000 });
	});

	test("2.3a. profile icon navigates to Player Profile for selected player", async ({ page }, testInfo) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		const mobile = isMobileProject(testInfo);
		const profileBtn = mobile ? page.getByTestId("header-profile") : page.getByTestId("nav-sidebar-profile");
		await expect(profileBtn).toBeVisible({ timeout: 15000 });
		await profileBtn.click();
		await expect(page.getByTestId("player-profile-page")).toBeVisible({ timeout: 20000 });
		await expect(page.getByRole("heading", { name: DEFAULT_PLAYER })).toBeVisible({ timeout: 15000 });
	});

	test("2.4. should submit chatbot query and receive response", async ({ page }) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		await waitForChatbot(page);
		// Fills input and clicks send; helper waits for answer container with a long ceiling for Neo4j-backed queries.
		await submitChatbotQuery(page, `How many goals has ${DEFAULT_PLAYER} scored?`);
		// Visible answer bubble / region under the composer (same timeout as helper’s expect).
		await expect(page.getByTestId("chatbot-answer")).toBeVisible({ timeout: 120000 });
	});

	test("2.5. should display example questions when a player is selected", async ({ page }) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		await waitForChatbot(page);
		// Chip row of suggested prompts appears under the input to guide first-time users.
		await expect(page.getByTestId("chatbot-example-question-0")).toBeVisible({ timeout: 20000 });
	});

	test("2.6. should allow clicking example questions", async ({ page }) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		await waitForChatbot(page);
		const ex = page.getByTestId("chatbot-example-question-0");
		// One tap should populate/send like typing manually (implementation may auto-submit).
		await ex.click({ timeout: 15000 });
		await expect(page.getByTestId("chatbot-answer")).toBeVisible({ timeout: 120000 });
	});

	test("2.7. should display recently selected players", async ({ page }) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		// Changing player shows the recent ones as faces until something is typed.
		await page.getByTestId("home-edit-player-button").click({ timeout: 10000 });
		await expect(page.getByText("Your recent players, until you type.")).toBeVisible({ timeout: 15000 });
		await expect(page.getByTestId("player-selection-option").filter({ hasText: DEFAULT_PLAYER })).toBeVisible({ timeout: 10000 });
	});

	test("2.7a. someone who has been before is welcomed back, and can go straight to their stats", async ({ page }) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		await page.reload();
		await expect(page.getByTestId("welcome-back").getByRole("heading", { name: DEFAULT_PLAYER })).toBeVisible({ timeout: 15000 });
		await page.getByTestId("welcome-stats").click();
		await expect(page.getByTestId("stats-page-heading").first()).toBeVisible({ timeout: 20000 });
	});

	test("2.8. should open example questions modal and display specific question", async ({ page }) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		await waitForChatbot(page);
		// “Show more” expands a dialog with a scrollable library of canned questions.
		await page.getByTestId("chatbot-show-more-example-questions").click({ timeout: 15000 });
		await expect(page.getByRole("heading", { name: "Example Questions" })).toBeVisible({ timeout: 15000 });
		await expect(page.getByRole("button", { name: /Select question:/i }).first()).toBeVisible({ timeout: 10000 });
	});

	test("2.9. when an example question is clicked in the example questions modal, it should close the modal, load the question into the chatbot input and submit the question", async ({
		page,
	}) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		await waitForChatbot(page);
		await page.getByTestId("chatbot-show-more-example-questions").click({ timeout: 15000 });
		// Choosing a row should close modal and pipeline the same path as manual submit.
		await page
			.getByRole("button", { name: /Select question:/i })
			.first()
			.click({ timeout: 15000 });
		await waitForChatbot(page);
		await expect(page.getByTestId("chatbot-answer")).toBeVisible({ timeout: 120000 });
	});

	test("2.10. stats filter and stats navigation icons should not be visible", async ({ page }, testInfo) => {
		await page.goto("/");
		await selectPlayer(page, DEFAULT_PLAYER);
		await waitForChatbot(page);
		const mobile = isMobileProject(testInfo);
		if (mobile) {
			// On Home, top bar must not show stats-only funnel / stats nav menu (those appear after entering Stats).
			await expect(page.getByTestId("header-filter")).toHaveCount(0);
			await expect(page.getByTestId("header-menu")).toHaveCount(0);
		} else {
			// Desktop: left rail is Home nav only - no stats sidebar filter/menu test ids mounted.
			await expect(page.getByTestId("nav-sidebar-filter")).toHaveCount(0);
			await expect(page.getByTestId("nav-sidebar-menu")).toHaveCount(0);
		}
	});

	test("2.11. develop deploy shows Dev badge on home header", async ({ page }, testInfo) => {
		const isDevelopVariant = process.env.BRANCH === "develop" || process.env.NEXT_PUBLIC_SITE_VARIANT === "develop";
		if (!isDevelopVariant) {
			test.skip(true, "Dev badge assertion is only applicable on develop deploy variant.");
			return;
		}
		await page.goto("/");
		const mobile = isMobileProject(testInfo);
		if (mobile) {
			await expect(page.getByTestId("home-dev-badge")).toBeVisible({ timeout: 15000 });
		} else {
			await expect(page.getByTestId("home-dev-badge-sidebar")).toBeVisible({ timeout: 15000 });
		}
	});
});
