/** @jest-environment jsdom */
import { boxes, device, moves, resetDevice } from "../../mocks/motionDom";
import { existsSync, readFileSync } from "node:fs";
import { createElement as h } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);
jest.mock("@/lib/motion/seen", () => ({ ...jest.requireActual("@/lib/motion/seen"), claimEntrance: (key: string) => jest.requireActual("../../mocks/motionDom").claimEntrance(key) }));

import LastFinish from "@/components/motion/LastFinish";
import SeasonStrips from "@/components/motion/SeasonStrips";
import { FantasyReceipt } from "@/components/motion/scenes/player";
import { SquadDeal, sortSquad } from "@/components/motion/scenes/clubinfo";
import { barHeight, STRIP_HEIGHT } from "@/lib/motion/strips";
import { dayOf, groupSeasonGames, recordOf } from "@/lib/stats/seasonGames";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";

const settle = (ms: number): Promise<void> => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(cleanup);

describe("sorting the squad", () => {
	const players = [
		{ playerName: "Oscar Pell", appearances: 20, goals: 1, assists: 9 },
		{ playerName: "Dan Harwick", appearances: 18, goals: 14, assists: 0 },
		{ playerName: "Luke Bangs", appearances: 11, goals: 14, assists: 3 },
	];
	const order = (): (string | undefined)[] => Array.from(document.querySelectorAll<HTMLElement>("[data-player]")).map((e) => e.dataset.player);

	it("puts the most first, and splits level players by games", () => {
		expect(sortSquad(players, "goals").map((p) => p.playerName)).toEqual(["Dan Harwick", "Luke Bangs", "Oscar Pell"]);
		expect(sortSquad(players, "assists").map((p) => p.playerName)).toEqual(["Oscar Pell", "Luke Bangs", "Dan Harwick"]);
	});

	it("deals the captain first, then glides every card to its new place", async () => {
		// Each card sits one row below the last
		Object.defineProperty(HTMLElement.prototype, "offsetTop", { configurable: true, get(this: HTMLElement) { return this.dataset.player ? order().indexOf(this.dataset.player) * 100 : 0; } });
		render(h(SquadDeal, { players, captains: ["Luke Bangs"], playKey: "a" }));
		await settle(5000);
		expect(order()).toEqual(["Luke Bangs", "Oscar Pell", "Dan Harwick"]);
		expect(screen.getByRole("button", { name: "Games" }).getAttribute("aria-pressed")).toBe("true");
		moves.length = 0;
		fireEvent.click(screen.getByRole("button", { name: "Goals" }));
		expect(order()).toEqual(["Dan Harwick", "Luke Bangs", "Oscar Pell"]);
		expect(moves).toHaveLength(3);
		expect(moves[0].keyframes[0].transform).toBe("translate(0px, 200px)");
		expect(moves.every((m) => m.keyframes[m.keyframes.length - 1].transform === "none")).toBe(true);
		delete (HTMLElement.prototype as { offsetTop?: number }).offsetTop;
	});

	it("just changes the order with reduced motion, and has no buttons without goals to sort by", () => {
		device.reduced = true;
		const { unmount } = render(h(SquadDeal, { players, captains: [], playKey: "a" }));
		fireEvent.click(screen.getByRole("button", { name: "Assists" }));
		expect(order()[0]).toBe("Oscar Pell");
		expect(moves).toHaveLength(0);
		unmount();
		render(h(SquadDeal, { players: players.map(({ playerName, appearances }) => ({ playerName, appearances })), captains: [], playKey: "a" }));
		expect(screen.queryAllByRole("button")).toHaveLength(0);
	});
});

describe("one line per season", () => {
	it("draws taller bars for better ratings, inside the strip", () => {
		const heights = [2, 4, 5.5, 7, 9, 10].map(barHeight);
		expect(heights).toEqual([...heights].sort((a, b) => a - b));
		// Room is left for the ball that sits on top
		expect(heights[heights.length - 1]).toBe(STRIP_HEIGHT - 9);
		expect(barHeight(null)).toBeGreaterThan(0);
	});

	it("groups database rows by season, whichever way they are written", () => {
		const row = { id: "1", opposition: "Oxted", result: "W", date: "2025-09-06", homeOrAway: "Home", scored: { toNumber: () => 3 }, conceded: 1, rating: 7.849, goals: 2 };
		const [first, second] = groupSeasonGames([{ ...row, season: "2025/26" }, { ...row, season: "2024-25", rating: null }]);
		expect(first).toEqual({ season: "2025/26", games: [{ id: "1", date: "2025-09-06", home: true, opposition: "Oxted", result: "W", scored: 3, conceded: 1, rating: 7.8, goals: 2 }] });
		expect(second.season).toBe("2024/25");
		expect(second.games[0].rating).toBeNull();
	});

	it("opens one season at a time and leads to every game", async () => {
		const onAll = jest.fn();
		const seasons = groupSeasonGames([
			{ season: "2025/26", id: "a", opposition: "Oxted", result: "W", scored: 3, conceded: 1, rating: 8, goals: 2 },
			{ season: "2024/25", id: "b", opposition: "Horley", result: "L", scored: 0, conceded: 2, rating: 5, goals: 0 },
		]);
		render(h(SeasonStrips, { seasons, playKey: "a", onAll }));
		await settle(4000);
		expect(document.querySelectorAll(".mo-strip-bars svg")).toHaveLength(1);
		const [first, second] = screen.getAllByRole("button");
		fireEvent.click(first);
		expect(first.getAttribute("aria-expanded")).toBe("true");
		fireEvent.click(second);
		expect(first.getAttribute("aria-expanded")).toBe("false");
		expect(second.getAttribute("aria-expanded")).toBe("true");
		await settle(1000);
		expect(document.body.textContent).toContain("Horley");
		fireEvent.click(screen.getByText("See all 2 games"));
		expect(onAll).toHaveBeenCalledTimes(1);
	});
});

describe("a season's results", () => {
	const long = "Shene Old Grammarians First Eleven";
	const seasons = groupSeasonGames([
		{ season: "2026/27", id: "a", date: "2026-09-12", homeOrAway: "Away", opposition: long, result: "W", scored: 10, conceded: 1, rating: 10, goals: 2 },
		{ season: "2026/27", id: "b", date: "2026-09-19", homeOrAway: "Home", opposition: "Oxted", result: "L", scored: 0, conceded: 2, rating: null, goals: 0 },
	]);
	it.each([false, true])("shows every detail of every game, in the same columns (reduced motion %s)", async (reduced) => {
		device.reduced = reduced;
		render(h(SeasonStrips, { seasons, playKey: "r", onAll: jest.fn() }));
		await settle(4000);
		fireEvent.click(screen.getAllByRole("button")[0]);
		await settle(2000);
		const lines = Array.from(document.querySelectorAll(".mo-game"));
		expect(lines.map((l) => l.children.length)).toEqual([4, 4, 4]);
		expect(lines[1].textContent).toBe(`Wwon${long}12 Sep, Away2 goals10-110.0`);
		expect(lines[2].textContent).toBe("LlostOxted19 Sep, Home0-2-");
		expect(document.querySelector(".truncate")).toBeNull();
	});
	it("gives the score and rating fixed room, and lets only the name give way", () => {
		const css = readFileSync("app/picks.css", "utf8");
		expect(css).toMatch(/\.mo-game \{[^}]*grid-template-columns: 26px minmax\(0, 1fr\) 40px 44px/);
	});
	it("adds up the season, and copes with a date or result it cannot read", () => {
		expect(recordOf([{ result: "W" }, { result: "W" }, { result: "L" }, { result: "" }])).toEqual({ W: 2, D: 0, L: 1 });
		expect(dayOf("2026-09-12T14:00:00Z")).toBe("12 Sep");
		expect([dayOf(""), dayOf(undefined), dayOf("soon")]).toEqual(["", "", ""]);
	});
});

describe("fantasy points", () => {
	const entries = [{ stat: "Goals", points: 75, value: 14 }, { stat: "Assists", points: 30, value: 10 }, { stat: "Yellow Cards", points: -3, value: 3 }];
	const total = (): string | null => screen.getByTestId("fantasy-total").textContent;
	it("adds each line into the total by the kit, with no total row underneath", async () => {
		render(h(FantasyReceipt, { name: "Luke Bangs", entries, total: 102 }));
		await settle(0);
		const seen = [total()];
		for (let i = 0; i < 30; i++) {
			await settle(100);
			if (seen[seen.length - 1] !== total()) seen.push(total());
		}
		expect(seen).toEqual(["0", "75", "105", "102"]);
		expect(document.querySelector(".sc-total")).toBeNull();
		expect(document.querySelectorAll(".sc-receipt-points > i")).toHaveLength(3);
	});
	it("just shows the total with reduced motion, or with nothing to add up", () => {
		device.reduced = true;
		const { unmount } = render(h(FantasyReceipt, { name: "Luke Bangs", entries, total: 1361 }));
		expect(total()).toBe("1,361");
		unmount();
		render(h(FantasyReceipt, { name: "Luke Bangs", entries: [], total: 0 }));
		expect(total()).toBe("0");
		expect(document.querySelector("li")).toBeNull();
	});
});

it("has no jump bar: the stats menu does that job", () => {
	expect(existsSync("components/motion/JumpBar.tsx")).toBe(false);
	expect(readFileSync("components/stats/PlayerStats.tsx", "utf8")).not.toMatch(/JumpBar/);
});

describe("last season until the new one starts", () => {
	it("marks our row with where we finished, and copes when we are not in the table", () => {
		const rows = [1, 2, 3].map((position) => ({ position, team: `Team ${position}`, points: 40 - position }));
		const { unmount } = render(h(LastFinish, { rows, us: 2, last: "2025/26", playKey: "a" }));
		expect(document.querySelector("[data-us]")?.textContent).toBe("3Team 33rd37");
		unmount();
		render(h(LastFinish, { rows, us: -1, last: "2025/26", playKey: "a" }));
		expect(document.querySelector("[data-us], .mo-last-stamp")).toBeNull();
	});
});
