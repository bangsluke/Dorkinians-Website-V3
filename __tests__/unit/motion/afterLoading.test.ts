/** @jest-environment jsdom */
import { boxes, device, drawn, moves, resetDevice } from "../../mocks/motionDom";
import { createElement as h, useRef, type ReactElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);

import ConfirmModal from "@/components/modals/ConfirmModal";
import BadgeFlip from "@/components/motion/BadgeFlip";
import FormBoxes, { type FormBox } from "@/components/motion/FormBoxes";
import PartnershipPasses from "@/components/motion/PartnershipPasses";
import PointsFly, { countUp } from "@/components/motion/PointsFly";
import ResultsRing from "@/components/motion/ResultsRing";
import Reveal from "@/components/motion/Reveal";
import SeasonShelf from "@/components/motion/SeasonShelf";
import SignalBall from "@/components/motion/SignalBall";
import StatTiles from "@/components/motion/StatTiles";
import Unfold from "@/components/motion/Unfold";
import { DealtTable, lastColumn, LastColumnCell, LastColumnHead } from "@/components/motion/scenes/league";
import { MonthCards, podiumStory } from "@/components/motion/scenes/week";
import Bone, { BlankMedal, chalkKind, WarmUpShirt } from "@/components/skeletons/Bone";
import InfoDot from "@/components/ui/InfoDot";
import { startEncores } from "@/lib/motion/encore";
import { growInfo, shrinkInfo } from "@/lib/motion/infoPop";
import { keepBall, passOrder } from "@/lib/motion/keepBall";
import { nextTarget, showTarget, targetOf } from "@/lib/motion/nextTarget";
import { clearParticles } from "@/lib/motion/particles";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { peekNote, seasonPeeks, shortSeason, teamPeeks } from "@/lib/motion/seasonPeek";
import { turnOf, turnTrophies } from "@/lib/motion/turnTrophies";
import { foldOut, useFoldedRows } from "@/lib/motion/unfold";
import { ENCORE_EVENT } from "@/lib/motion/useEncore";

const wait = async (ms: number): Promise<void> => {
	await act(async () => {
		await jest.advanceTimersByTimeAsync(ms);
	});
};
const $ = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector) as HTMLElement;
const all = (selector: string): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>(selector));
const page = (html: string): void => void (document.body.innerHTML = html);
const itsTurn = (el: Element): void => act(() => void el.dispatchEvent(new CustomEvent(ENCORE_EVENT)));
const tap = (el: Element): void => act(() => void el.dispatchEvent(new Event("pointerdown", { bubbles: true })));
const tile = (label: string, value: string): string => `<div class="tile"><i>${label}</i><b class="mo-num">${value}</b></div>`;

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(() => {
	cleanup();
	clearParticles();
	// Not cleared: the animation library would wait for ever for a frame that never comes.
	jest.advanceTimersByTime(1000);
});

describe("loading in chalk", () => {
	it("scribbles lines, draws boxes and rounds circles, at the size it was asked for", () => {
		expect([chalkKind(16, false), chalkKind("20px", false), chalkKind(220, false), chalkKind("100%", false), chalkKind(36, true)]).toEqual(["line", "line", "box", "box", "round"]);
		render(h(Bone, { height: 14, width: "60%", count: 3, className: "mb-2" }));
		expect(all(".chalk-line.mb-2")).toHaveLength(3);
		expect($(".chalk").style.width).toBe("60%");
		expect($(".chalk").style.height).toBe("14px");
	});
	it("is still the grey block on a device that has not taken the update", () => {
		device.released = false;
		render(h(Bone, { height: 14 }));
		expect(all(".chalk")).toHaveLength(0);
		expect(all(".react-loading-skeleton")).toHaveLength(1);
	});
	it("keeps shirts and medals out of what is read aloud", () => {
		render(h("div", {}, h(WarmUpShirt, { index: 1 }), h(BlankMedal, { index: 2 })));
		expect(all("[aria-hidden='true'].chalk-shirt, [aria-hidden='true'].chalk-medal")).toHaveLength(2);
	});
});

describe("next target", () => {
	it("is always the next round number up", () => {
		expect(nextTarget(47)).toMatchObject({ target: 50, toGo: 3 });
		expect(nextTarget(50)).toMatchObject({ target: 60, toGo: 10 });
		expect(nextTarget(158)).toMatchObject({ target: 200, toGo: 42 });
		expect(nextTarget(1984)).toMatchObject({ target: 2000, toGo: 16 });
		expect(nextTarget(13220)).toMatchObject({ target: 14000, toGo: 780 });
	});
	it("is only for totals worth chasing", () => {
		page(tile("Apps", "1,158") + tile("Cards/90", "12") + tile("Goals", "3") + tile("Conceded", "40") + tile("Form", "7.2") + tile("Red Cards", "9"));
		expect(all(".tile").map((t) => targetOf(t)?.target ?? null)).toEqual([1500, null, null, null, null, null]);
	});
	it("says what is left, then goes", async () => {
		page(tile("Goals", "47"));
		showTarget($(".tile"));
		expect($(".mo-target").textContent).toBe("3 to 50");
		expect($(".mo-target").getAttribute("aria-hidden")).toBe("true");
		await wait(4100);
		expect(all(".mo-target")).toHaveLength(0);
	});
});

describe("whose turn it is", () => {
	it("goes to one of the sections with a move of its own, about every 15 seconds", async () => {
		page('<div data-mo="done"><p data-encore="ring">A</p><p data-encore="table">B</p><b class="mo-num">3</b></div>');
		let here = "";
		document.elementFromPoint = () => $(here);
		const went: string[] = [];
		for (const name of ["ring", "table"]) $(`[data-encore="${name}"]`).addEventListener(ENCORE_EVENT, () => went.push(name));
		here = '[data-encore="ring"]';
		const stop = startEncores();
		await wait(7100);
		expect(went).toEqual(["ring"]);
		await wait(13000);
		expect(went).toEqual(["ring"]);
		// Both can be seen now, so it is the other one's turn.
		document.elementFromPoint = () => document.body;
		await wait(4000);
		expect(went).toEqual(["ring", "table"]);
		here = '[data-encore="table"]';
		document.elementFromPoint = () => $(here);
		await wait(17000);
		expect(went).toEqual(["ring", "table", "table"]);
		stop();
	});
});

describe("results ring", () => {
	const data = [{ name: "Wins", value: 9, color: "#0f0" }, { name: "Draws", value: 2, color: "#ff0" }, { name: "Losses", value: 3, color: "#f00" }];
	const middle = (): string => $("[data-encore='ring']").textContent ?? "";
	it("reads itself out, then goes back to games", async () => {
		render(h(ResultsRing, { data, playKey: "a" }));
		await wait(4000);
		itsTurn($("[data-encore='ring']"));
		await wait(50);
		expect(middle()).toContain("wins");
		await wait(1400);
		expect(middle()).toContain("draws");
		await wait(1400);
		expect(middle()).toContain("losses");
		await wait(1400);
		expect(middle()).toContain("games");
	});
	it("stops at a tap", async () => {
		render(h(ResultsRing, { data, playKey: "b" }));
		await wait(4000);
		itsTurn($("[data-encore='ring']"));
		await wait(50);
		tap($("[data-encore='ring']"));
		await wait(5000);
		expect(middle()).toContain("games");
	});
});

describe("partnership passes", () => {
	it("send the ball round again, then put it away", async () => {
		render(h(PartnershipPasses, { player: "Luke Bangs", partners: ["Oscar Pell", "Dan Harwick"].map((name) => ({ name, matches: 20, winRate: 60 })), measure: "bestWinRate", playKey: "a" }));
		await wait(9000);
		const resting = document.querySelectorAll("svg *").length;
		itsTurn($("[data-encore='passes']"));
		expect(document.querySelectorAll("svg *").length).toBeGreaterThan(resting);
		await wait(9000);
		expect(document.querySelectorAll("svg *").length).toBe(resting);
	});
});

describe("league table", () => {
	const row = { points: 41, won: 13, played: 20 };
	it("works out points per game and win rate from the row itself", () => {
		expect([0, 1, 2].map((v) => lastColumn(v, row))).toEqual([41, "2.05", "65%"]);
		expect([1, 2].map((v) => lastColumn(v, { points: 0, won: 0, played: 0 }))).toEqual(["-", "-"]);
	});
	it("turns its last column over and always ends back on points", async () => {
		const cells = h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, h(LastColumnHead)))), h("tbody", {}, h("tr", {}, h("td", {}, h(LastColumnCell, { row, index: 0 })))));
		render(h(DealtTable, { playKey: "a", children: cells }));
		await wait(3000);
		const seen = (): string => `${$("th").textContent} ${$("td").textContent}`;
		expect(seen()).toBe("Pts 41");
		itsTurn($("[data-encore='table']"));
		await wait(10);
		expect(seen()).toBe("PPG 2.05");
		await wait(2400);
		expect(seen()).toBe("Win % 65%");
		await wait(2400);
		expect(seen()).toBe("Pts 41");
	});
});

describe("month cards", () => {
	const top = (names: string[], scores = [40, 33, 30]) => names.map((playerName, i) => ({ playerName, score: scores[i] }));
	const abc = ["Oscar Pell", "Dan Harwick", "Tom Ellery"];
	it("only says what the scores say", () => {
		expect(podiumStory(top(abc))).toEqual(["Oscar Pell is 7 points clear", "103 points between the three of them"]);
		expect(podiumStory(top(abc, [34, 33, 30]))[0]).toBe("Oscar Pell is 1 point clear");
		expect(podiumStory(top(abc, [33, 33, 30]))[0]).toBe("Oscar Pell and Dan Harwick are level");
		expect(podiumStory(top(abc, [33, 33, 33]))[0]).toBe("All three are level");
	});
	it("catches the light and changes its line, then changes it back", async () => {
		render(h(MonthCards, { top: top(abc) }));
		await wait(4000);
		moves.length = 0;
		itsTurn($("[data-encore='cards']"));
		expect(moves.filter((m) => m.el.classList.contains("pk-card-shine"))).toHaveLength(3);
		await wait(1600);
		expect($(".pk-story").textContent).toContain("between the three");
		await wait(5100);
		expect($(".pk-story").textContent).toContain("clear");
	});
	it("deals a new card only where the player has changed", async () => {
		const view = render(h(MonthCards, { top: top(abc) }));
		await wait(4000);
		moves.length = 0;
		view.rerender(h(MonthCards, { top: top(["Oscar Pell", "Sam Rudge", "Tom Ellery"]) }));
		expect(moves.map((m) => (m.el as HTMLElement).dataset.who)).toEqual(["Sam Rudge"]);
		expect(all(".pk-card")).toHaveLength(3);
	});
	it("just shows the new month with reduced motion", async () => {
		device.reduced = true;
		const view = render(h(MonthCards, { top: top(abc) }));
		view.rerender(h(MonthCards, { top: top(["Tom Ellery", "Oscar Pell", "Sam Rudge"]) }));
		await wait(100);
		expect(moves).toHaveLength(0);
		expect(all(".pk-card").map((e) => e.dataset.who)).toEqual(["Tom Ellery", "Oscar Pell", "Sam Rudge"]);
	});
});

describe("the team keeps the ball", () => {
	it("passes to everyone once and back to where it started", () => {
		const order = passOrder([{ x: 50, y: 5 }, { x: 20, y: 40 }, { x: 80, y: 40 }, { x: 50, y: 80 }]);
		expect(order).toEqual([0, 2, 1, 3, 0]);
	});
	it("hops each shirt and stops when told", () => {
		page('<div id="pitch"><i id="ball"></i><b>1</b><b>2</b><b>3</b></div>');
		const stop = keepBall($("#pitch"), $("#ball"), all("b"));
		expect(new Set(moves.map((m) => m.el)).size).toBe(4);
		stop();
		expect(moves.every((m) => m.ended)).toBe(true);
	});
	it("does not start with reduced motion", () => {
		device.reduced = true;
		page('<div id="pitch"><i id="ball"></i><b>1</b><b>2</b></div>');
		keepBall($("#pitch"), $("#ball"), all("b"));
		expect(moves).toHaveLength(0);
	});
});

describe("points flying up", () => {
	const Scene = ({ week, points, total }: { week: string; points: number[]; total: number }): ReactElement => {
		const pitch = useRef<HTMLDivElement>(null);
		const sum = useRef<HTMLElement>(null);
		return h("div", { "data-points-shell": true }, h("b", { ref: sum, id: "total", "data-value": total }, total), h(Reveal, { playKey: "pitch", length: 3950, children: h("div", { ref: pitch }, points.map((n, i) => h("i", { key: i, "data-testid": "totw-player", "data-points": n }, n)), h(PointsFly, { pitch, total: sum, teamKey: week })) }));
	};
	it("counts in step and always ends on the real total", () => {
		expect(countUp([10, 20, 10], 40)).toEqual([10, 30, 40]);
		expect(countUp([10, 20, 10], 44)[2]).toBe(44);
		expect(countUp([0, 0], 7)[1]).toBe(7);
	});
	it("lands on the total for each new week, and leaves nothing behind", async () => {
		const view = render(h(Scene, { week: "1", points: [12, 28], total: 40 }));
		await wait(1700);
		expect(all(".mo-points-fly").length).toBeGreaterThan(0);
		await wait(3000);
		expect($("#total").textContent).toBe("40");
		expect(all(".mo-points-fly")).toHaveLength(0);
		view.rerender(h(Scene, { week: "2", points: [9, 9], total: 18 }));
		await wait(100);
		expect($("#total").textContent).toBe("0");
		await wait(4000);
		expect($("#total").textContent).toBe("18");
	});
	it("shows the total at once when tapped, or when the picture is taken", async () => {
		render(h(Scene, { week: "1", points: [12, 28], total: 40 }));
		await wait(300);
		tap(document.body);
		expect($("#total").textContent).toBe("40");
		await wait(4000);
		expect(all(".mo-points-fly")).toHaveLength(0);
	});
});

describe("tap a number to open it", () => {
	const rows = [{ season: "2023/24", gamesPlayed: 20, wins: 9, goalsScored: 44, teamCleanSheets: 3 }, { season: "2024/25", gamesPlayed: 22, wins: 13, goalsScored: 61, teamCleanSheets: 5 }];
	it("only opens when the seasons add up to the number on the box", () => {
		expect(Object.keys(teamPeeks(rows, { gamesPlayed: 42, wins: 22, goalsScored: 999, cleanSheets: 8 }))).toEqual(["Games", "Wins", "Clean Sheets"]);
		expect(teamPeeks(rows.slice(0, 1), { gamesPlayed: 20 })).toEqual({});
		expect(seasonPeeks(rows, [{ key: "a", label: "A", icon: "", total: 0, of: () => 0 }])).toEqual({});
	});
	it("writes its note from the numbers", () => {
		expect(shortSeason("2023-24")).toBe("23/24");
		expect(peekNote([{ season: "2023/24", value: 9 }, { season: "2024/25", value: 13 }])).toBe("Best: 13 in 24/25");
		expect(peekNote([{ season: "2023/24", value: 9 }, { season: "2024/25", value: 9 }])).toBe("Best: 9, in 2 seasons");
	});
	it("opens on a tap or Enter, and closes on a tap or Escape", async () => {
		render(h(StatTiles, { playKey: "a", peeks: teamPeeks(rows, { gamesPlayed: 42, wins: 22 }), children: [h("div", { key: 1, "data-peek": "Wins" } as object, "Wins 22"), h("div", { key: 2 }, "Players 60")] }));
		const wins = screen.getByRole("button", { name: /Wins 22, show each season/ });
		expect(screen.getAllByRole("button")).toHaveLength(1);
		fireEvent.click(wins);
		expect(screen.getByTestId("season-peek").getAttribute("aria-label")).toContain("2024/25, 13");
		fireEvent.click(screen.getByTestId("season-peek"));
		await wait(1500);
		expect(screen.queryByTestId("season-peek")).toBeNull();
		fireEvent.keyDown(wins, { key: "Enter" });
		expect(screen.getByTestId("season-peek")).toBeTruthy();
		fireEvent.keyDown(document, { key: "Escape" });
		await wait(1500);
		expect(screen.queryByTestId("season-peek")).toBeNull();
	});
	it("is not offered to a device that has not taken the update", () => {
		device.released = false;
		render(h(StatTiles, { playKey: "a", peeks: teamPeeks(rows, { gamesPlayed: 42 }), children: h("div", { "data-peek": "Games" } as object, "Games 42") }));
		expect(screen.queryByRole("button")).toBeNull();
	});
});

describe("recent results", () => {
	const boxes10: FormBox[] = [null, ...["L", "W"].map((result, i) => ({ result, opposition: `Opponent ${i}`, homeOrAway: "Away", compType: "Cup", goalsScored: 2 + i, goalsConceded: 1, colour: "" }))];
	const form = (open: boolean): ReactElement => h(FormBoxes, { boxes: boxes10, open, playKey: "f", boxProps: () => ({ ref: () => {} }) });
	it("open out to say who, where and the score, then pack away", async () => {
		const view = render(form(false));
		expect(document.body.textContent).toBe("LW");
		view.rerender(form(true));
		await wait(1500);
		expect(all(".mo-form-row").map((r) => r.textContent)).toEqual(["LOpponent 0Away, Cup2-1", "WOpponent 1Away, Cup3-1"]);
		view.rerender(form(false));
		await wait(1500);
		expect(document.body.textContent).toBe("LW");
	});
});

describe("trophies", () => {
	it("face you in the middle and turn away at the edges, either side", () => {
		expect(turnOf(0)).toEqual({ turn: 0, light: 1 });
		expect(turnOf(1).turn).toBeGreaterThan(40);
		expect(turnOf(-1).turn).toBe(-turnOf(1).turn);
		expect(turnOf(9).light).toBeCloseTo(0.3);
	});
	it("turn as the cabinet is swiped, and stand straight when it is put away", async () => {
		page('<div id="c"><p class="mo-trophy"><span id="near"><img></span></p><p class="mo-trophy"><span id="far"><img></span></p></div>');
		boxes.set($("#c"), { left: 0, top: 0, width: 300, height: 100 });
		boxes.set($("#near"), { left: 120, top: 0, width: 60, height: 60 });
		boxes.set($("#far"), { left: 280, top: 0, width: 60, height: 60 });
		const stop = turnTrophies($("#c"));
		expect($("#near img").style.transform).toBe("");
		expect($("#far img").style.transform).toContain("rotateY(");
		boxes.set($("#far"), { left: 120, top: 0, width: 60, height: 60 });
		$("#c").dispatchEvent(new Event("scroll"));
		await wait(20);
		expect($("#far img").style.transform).toBe("");
		stop();
	});
});

describe("badge turning over", () => {
	const badge = { from: document.body.getBoundingClientRect(), tier: "silver", progress: 0.62, details: h("p", {}, "Goals: 62 of 100") };
	it.each([false, true])("can be read and closed (reduced motion: %s)", async (reduced) => {
		device.reduced = reduced;
		const close = jest.fn();
		const view = render(h(BadgeFlip, { badge, onClose: close }));
		await wait(1000);
		expect(screen.getByRole("dialog").textContent).toContain("Goals: 62 of 100");
		expect($(".mo-badge-bar i").style.width).toBe("62%");
		fireEvent.click(screen.getByRole("button", { name: "Close" }));
		expect(close).toHaveBeenCalledTimes(1);
		view.rerender(h(BadgeFlip, { badge: null, onClose: close }));
		await wait(1000);
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});

describe("seasons on a shelf", () => {
	it("pulls one out with a link to it, and puts it back", async () => {
		render(h(SeasonShelf, { seasons: ["2024/25", "2023/24"], name: "Luke Bangs", hrefFor: (s: string) => `/wrapped/x?season=${s}` }));
		expect(screen.queryByRole("link")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Season 2023/24" }));
		await wait(1000);
		expect(screen.getByRole("link").getAttribute("href")).toBe("/wrapped/x?season=2023/24");
		fireEvent.click(screen.getByRole("button", { name: "Season 2023/24" }));
		await wait(1000);
		expect(screen.queryByRole("link")).toBeNull();
	});
});

describe("lists unfolding", () => {
	const list = (open: boolean): ReactElement => h(Unfold, { open, children: h("ul", {}, h("li", {}, "One")) });
	it("does not unfold what was already open, only what is opened", async () => {
		const view = render(list(true));
		expect($(".mo-unfold").dataset.open).toBe("false");
		view.rerender(list(false));
		await wait(1000);
		expect(screen.queryByText("One")).toBeNull();
		view.rerender(list(true));
		expect(screen.getByText("One")).toBeTruthy();
		expect($(".mo-unfold").dataset.open).toBe("true");
	});
	it("only opens and closes with reduced motion", () => {
		device.reduced = true;
		const view = render(list(true));
		expect(all(".mo-unfold")).toHaveLength(0);
		view.rerender(list(false));
		expect(screen.queryByText("One")).toBeNull();
	});
	it("keeps what is inside when animation switches on after the page has loaded", () => {
		device.released = false;
		const view = render(list(true));
		const before = screen.getByText("One");
		expect(all(".mo-unfold")).toHaveLength(0);
		device.released = true;
		view.rerender(list(true));
		expect(all(".mo-unfold")).toHaveLength(1);
		expect(screen.getByText("One")).toBe(before);
	});
	it("folds out only the rows that were added", () => {
		const Rows = ({ names, shown }: { names: string[]; shown: boolean }): ReactElement => {
			const ref = useRef<HTMLUListElement>(null);
			useFoldedRows(ref, shown);
			return h("ul", { ref }, names.map((n) => h("li", { key: n }, n)));
		};
		const view = render(h(Rows, { names: ["a", "b"], shown: false }));
		view.rerender(h(Rows, { names: ["a", "b", "z"], shown: false }));
		expect(moves).toHaveLength(0);
		view.rerender(h(Rows, { names: ["a", "b", "c", "d", "z"], shown: true }));
		expect(moves.map((m) => m.el.textContent)).toEqual(["c", "d"]);
		moves.length = 0;
		device.reduced = true;
		foldOut(all("li"));
		expect(moves).toHaveLength(0);
	});
});

describe("the i", () => {
	it("opens its message at a tap and closes it at the next", async () => {
		render(h(InfoDot, { children: "What this means" }));
		const dot = screen.getByRole("button", { name: "What this means" });
		fireEvent.click(dot);
		await wait(100);
		expect(dot.getAttribute("aria-expanded")).toBe("true");
		fireEvent.click(dot);
		await wait(500);
		expect(dot.getAttribute("aria-expanded")).toBe("false");
	});
	it("grows out of the i, and a copy shrinks back and clears up", async () => {
		page('<p id="tip" role="tooltip">Hello</p>');
		growInfo($("#tip"), document.body.getBoundingClientRect());
		shrinkInfo($("#tip"), document.body.getBoundingClientRect());
		expect(moves).toHaveLength(2);
		expect(all("#tip")).toHaveLength(2);
		await wait(400);
		expect(all("#tip")).toHaveLength(1);
		device.reduced = true;
		growInfo($("#tip"), document.body.getBoundingClientRect());
		shrinkInfo($("#tip"), document.body.getBoundingClientRect());
		expect(moves).toHaveLength(2);
	});
});

describe("shown a card", () => {
	const ask = (onConfirm: () => void, onClose: () => void): ReactElement => h(ConfirmModal, { isOpen: true, title: "Reset filters?", message: "They will all go.", onConfirm, onClose });
	it("asks the same question with the same two answers", () => {
		const yes = jest.fn();
		const no = jest.fn();
		render(ask(yes, no));
		expect($(".mo-card").textContent).toContain("They will all go.");
		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		expect([yes.mock.calls.length, no.mock.calls.length]).toEqual([0, 1]);
		fireEvent.click(screen.getByRole("button", { name: "OK" }));
		expect(yes).toHaveBeenCalledTimes(1);
	});
	it("is the plain box on a device that has not taken the update", () => {
		device.released = false;
		render(ask(jest.fn(), jest.fn()));
		expect(all(".mo-card")).toHaveLength(0);
		expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
	});
});

describe("no signal", () => {
	const go = (what: "offline" | "online"): void => act(() => void window.dispatchEvent(new Event(what)));
	it("says so while there is none, then that it is back, then goes", async () => {
		render(h(SignalBall));
		expect(screen.queryByTestId("signal-ball")).toBeNull();
		go("offline");
		expect(screen.getByTestId("signal-ball").textContent).toContain("You have no signal");
		await wait(60000);
		expect(screen.getByTestId("signal-ball").dataset.flat).toBe("true");
		go("online");
		expect(screen.getByTestId("signal-ball").textContent).toContain("You are back online");
		await wait(3000);
		expect(screen.queryByTestId("signal-ball")).toBeNull();
	});
	it("goes away when tapped, and says nothing about coming back if it never went", () => {
		render(h(SignalBall));
		go("online");
		expect(screen.queryByTestId("signal-ball")).toBeNull();
		go("offline");
		fireEvent.click(screen.getByTestId("signal-ball"));
		expect(screen.queryByTestId("signal-ball")).toBeNull();
	});
	it("is not on a device that has not taken the update", () => {
		device.released = false;
		render(h(SignalBall));
		go("offline");
		expect(screen.queryByTestId("signal-ball")).toBeNull();
	});
});

it("draws no sparks by itself with reduced motion", async () => {
	device.reduced = true;
	render(h(MonthCards, { top: [40, 33, 30].map((score, i) => ({ playerName: `Player ${i}`, score })) }));
	itsTurn($("[data-encore='cards']"));
	await wait(3000);
	expect(drawn.canvases).toBe(0);
	expect(moves).toHaveLength(0);
});
