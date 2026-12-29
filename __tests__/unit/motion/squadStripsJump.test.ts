/** @jest-environment jsdom */
import { boxes, device, moves, resetDevice } from "../../mocks/motionDom";
import { createElement as h } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);
jest.mock("@/lib/motion/seen", () => ({ ...jest.requireActual("@/lib/motion/seen"), claimEntrance: (key: string) => jest.requireActual("../../mocks/motionDom").claimEntrance(key) }));

import JumpBar from "@/components/motion/JumpBar";
import LastFinish from "@/components/motion/LastFinish";
import SeasonStrips from "@/components/motion/SeasonStrips";
import { SquadDeal, sortSquad } from "@/components/motion/scenes/clubinfo";
import { readingAt } from "@/lib/motion/jump";
import { barHeight, STRIP_HEIGHT } from "@/lib/motion/strips";
import { groupSeasonGames } from "@/lib/stats/seasonGames";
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
		const row = { id: "1", opposition: "Oxted", result: "W", scored: { toNumber: () => 3 }, conceded: 1, rating: 7.849, goals: 2 };
		const [first, second] = groupSeasonGames([{ ...row, season: "2025/26" }, { ...row, season: "2024-25", rating: null }]);
		expect(first).toEqual({ season: "2025/26", games: [{ id: "1", opposition: "Oxted", result: "W", scored: 3, conceded: 1, rating: 7.8, goals: 2 }] });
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

describe("the jump bar", () => {
	it("knows which section is being read", () => {
		expect(readingAt([200, 900, 1500], 100)).toBe(0);
		expect(readingAt([-700, 90, 800], 100)).toBe(1);
		expect(readingAt([-900, -400, 60], 100)).toBe(2);
	});

	const page = (): { scroller: HTMLElement } => {
		Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 300 });
		render(h("div", { className: "overflow-y-auto", "data-testid": "scroller" }, h(JumpBar, { sections: ["one", "two", "gone"].map((id) => ({ id, label: id })) }), h("div", { id: "one" }), h("div", { id: "two" })));
		const scroller = screen.getByTestId("scroller");
		boxes.set(scroller, { left: 0, top: 0, width: 390, height: 600 });
		return { scroller };
	};
	afterEach(() => {
		delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
	});

	it.each([false, true])("only offers sections that are there, and goes to the one tapped (reduced motion %s)", async (reduced) => {
		device.reduced = reduced;
		const { scroller } = page();
		// The section moves up as the page scrolls down
		const two = document.getElementById("two") as HTMLElement;
		two.getBoundingClientRect = () => ({ top: 1000 - scroller.scrollTop }) as DOMRect;
		await settle(100);
		expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["one", "two"]);
		fireEvent.click(screen.getByRole("button", { name: "two" }));
		expect(screen.getByRole("button", { name: "two" }).getAttribute("aria-current")).toBe("location");
		if (reduced) expect(scroller.scrollTop).toBe(940);
		await settle(2000);
		expect(scroller.scrollTop).toBe(940);
	});

	it("lets go as soon as the page is touched", async () => {
		const { scroller } = page();
		(document.getElementById("two") as HTMLElement).getBoundingClientRect = () => ({ top: 1000 - scroller.scrollTop }) as DOMRect;
		fireEvent.click(screen.getByRole("button", { name: "two" }));
		await settle(200);
		fireEvent.touchMove(scroller);
		const where = scroller.scrollTop;
		await settle(2000);
		expect(where).toBeGreaterThan(0);
		expect(scroller.scrollTop).toBe(where);
	});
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
