import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { setPlayerDirectly, setupPlayerStatsPage, suppressInfoPopup, waitForChatbot } from "../utils/testHelpers";

/**
 * Security, number consistency and failure handling. These never skip: a missing control is a failure.
 */
const PLAYER = process.env.E2E_PLAYER_NAME || "Luke Bangs";
const CSRF = { "X-CSRF-Token": "e2e", Cookie: "csrf-token=e2e" };
const ALL = {
	timeRange: { type: "allTime", seasons: [] as string[], beforeDate: "", afterDate: "", startDate: "", endDate: "" },
	teams: [] as string[],
	location: ["Home", "Away"],
	opposition: { mode: "all", searchTerm: "" },
	competition: { mode: "types", types: ["League", "Cup", "Friendly"], searchTerm: "" },
	result: ["Win", "Draw", "Loss"],
	position: ["GK", "DEF", "MID", "FWD"],
};

async function stats(request: APIRequestContext, route: string, filters: object = ALL) {
	const response = await request.post(`/api/${route}`, { headers: CSRF, data: { playerName: PLAYER, filters } });
	expect(response.status(), route).toBe(200);
	return response.json();
}

async function openChatbot(page: Page) {
	await suppressInfoPopup(page);
	await page.goto("/", { waitUntil: "domcontentloaded" });
	await setPlayerDirectly(page, PLAYER);
	await page.reload({ waitUntil: "domcontentloaded" });
	await waitForChatbot(page);
}

async function ask(page: Page, question: string) {
	await page.getByTestId("chatbot-input").fill(question);
	await page.getByTestId("chatbot-submit").click();
}

// The service worker can fetch for the page, which would bypass the faked failures below
test.use({ serviceWorkers: "block" });

test.describe("Reliability", () => {
	test("11.1. signed-out visitors cannot use admin APIs or start a seed", async ({ request, baseURL }) => {
		const calls = [
			request.get("/api/admin/unanswered-questions"),
			request.get("/api/admin/seeder/jobs"),
			request.get("/api/admin/last-seed-run"),
		];
		for (const response of await Promise.all(calls)) expect(response.status(), response.url()).toBe(401);

		// Never send this to a deployed site: if the protection were missing, it would start a real production seed.
		// __tests__/unit/security covers the seed checks everywhere else.
		if (["localhost", "127.0.0.1"].includes(new URL(baseURL ?? "").hostname)) {
			const seed = await request.post("/api/trigger-seed", { headers: CSRF, data: {} });
			expect(seed.status(), seed.url()).toBe(401);
		}
	});

	test("11.2. chatbot api rejects empty and over-long questions", async ({ request }) => {
		for (const question of ["", "x".repeat(501)]) {
			const response = await request.post("/api/chatbot", { headers: CSRF, data: { question } });
			expect(response.status()).toBe(400);
		}
	});

	test("11.3. filtered numbers add up to the unfiltered total", async ({ request }) => {
		const total = (await stats(request, "player-data-filtered")).playerData;
		const home = (await stats(request, "player-data-filtered", { ...ALL, location: ["Home"] })).playerData;
		const away = (await stats(request, "player-data-filtered", { ...ALL, location: ["Away"] })).playerData;
		expect(home.appearances).toBeGreaterThan(0);
		expect(home.appearances + away.appearances).toBe(total.appearances);
		expect(home.allGoalsScored + away.allGoalsScored).toBe(total.allGoalsScored);
	});

	test("11.4. season totals and the chatbot agree with player stats", async ({ request }) => {
		const { playerData } = await stats(request, "player-data-filtered");
		const { seasonalStats } = await stats(request, "player-seasonal-stats");
		const sum = (key: string) => seasonalStats.reduce((total: number, season: Record<string, number>) => total + season[key], 0);
		expect(sum("appearances")).toBe(playerData.appearances);
		expect(sum("goals") + sum("penaltiesScored")).toBe(playerData.allGoalsScored);

		const response = await request.post("/api/chatbot", { headers: CSRF, data: { question: `How many goals has ${PLAYER} scored?`, userContext: PLAYER } });
		expect(response.status()).toBe(200);
		expect((await response.json()).answer).toMatch(new RegExp(`\\b${playerData.allGoalsScored}\\b`));
	});

	test("11.5. the team comparison matches each team's own numbers", async ({ request }) => {
		const post = async (data: object) => {
			const response = await request.post("/api/team-data-filtered", { headers: CSRF, data });
			expect(response.status()).toBe(200);
			return response.json();
		};
		const names = ["1st XI", "3rd XI"];
		const { teams } = await post({ teamNames: names, filters: ALL });
		for (const [index, teamName] of names.entries()) {
			const { teamData } = await post({ teamName, filters: ALL });
			expect(teams[index].team).toBe(teamName);
			expect(teams[index].data.gamesPlayed).toBe(teamData.gamesPlayed);
			expect(teams[index].data.goalsScored).toBe(teamData.goalsScored);
		}
	});

	test("11.6. a chatbot failure shows a message, and asking again works", async ({ page }) => {
		let failing = true;
		await page.route("**/api/chatbot", async (route) => {
			if (failing) return route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"down"}' });
			return route.continue();
		});
		await openChatbot(page);
		await ask(page, "How many goals have I scored?");
		await expect(page.getByText(/couldn't process your question/i).first()).toBeVisible({ timeout: 45000 });
		failing = false;
		await ask(page, "How many goals have I scored?");
		await expect(page.getByTestId("chatbot-answer")).toContainText(/\d/, { timeout: 45000 });
	});

	test("11.7. a share card failure shows a message, and trying again works", async ({ page }) => {
		let failing = true;
		await page.route("**/api/share/**", async (route) => {
			if (failing) return route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"down"}' });
			return route.continue();
		});
		await setupPlayerStatsPage(page, PLAYER);
		await page.getByTestId("share-stats-button").click();
		const dialog = page.getByTestId("share-stats-dialog");
		await expect(dialog.getByRole("alert")).toBeVisible({ timeout: 30000 });
		await expect(page.getByTestId("share-stats-share")).toBeDisabled();
		failing = false;
		await dialog.getByRole("button", { name: "Try again" }).click();
		await expect(page.getByTestId("share-stats-preview")).toBeVisible({ timeout: 30000 });
	});
});
