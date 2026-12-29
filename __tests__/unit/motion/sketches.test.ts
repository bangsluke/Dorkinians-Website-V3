/** @jest-environment jsdom */
import { device, resetDevice } from "../../mocks/motionDom";
import { createElement as h, type ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);

import MilestoneRoads from "@/components/motion/MilestoneRoads";
import StatMark from "@/components/motion/StatMark";
import { BadgeRace, MoreThisWay, SquadDeal } from "@/components/motion/scenes/clubinfo";
import PageShellSkeleton from "@/components/skeletons/PageShellSkeleton";
import * as sketches from "@/components/skeletons/Sketches";
import * as art from "@/lib/motion/chalkArt";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { rubOut } from "@/lib/motion/rubOut";
import { useNavigationStore } from "@/lib/stores/navigation";

const all = (selector: string): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>(selector));
const N = ["Luke Bangs", "Oscar Pell", "Dan Harwick"];

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
	document.body.innerHTML = "";
});
afterEach(() => {
	cleanup();
	jest.advanceTimersByTime(1000);
});

describe("the outlines", () => {
	const drawings: Record<string, string> = {};
	for (const [name, make] of Object.entries(art)) {
		if (typeof make !== "function" || make.length > 0) continue;
		drawings[name] = (make as () => string)();
	}
	it.each(Object.keys(drawings))("%s is a sound drawing, the same every time", (name) => {
		expect(drawings[name]).toMatch(/^M/);
		expect(drawings[name]).not.toMatch(/NaN|undefined|Infinity/);
		expect((art as unknown as Record<string, () => string>)[name]()).toBe(drawings[name]);
	});
});

describe("the loading pages", () => {
	const whole = ["PlayerStatsSketch", "TeamStatsSketch", "ClubStatsSketch", "CompareSketch", "PodiumSketch", "CaptainsSketch", "AwardsSketch", "CabinetSketch", "RoadsSketch", "RaceSketch", "RecordsSketch", "LeagueTableSketch", "LatestResultSketch", "SquadSketch", "LineupSketch", "BadgesSketch", "TicketSketch", "HeadlineSketch", "TimelineSketch", "ListSketch", "ProgressSketch", "FinishSketch", "HonoursSketch"];
	it.each(whole)("%s is drawn in chalk, and kept out of what is read aloud", (name) => {
		render(h((sketches as unknown as Record<string, ComponentType>)[name]));
		expect(all(".chalk").length).toBeGreaterThan(0);
		expect(all(".chalk").filter((el) => !el.closest("[aria-hidden='true']"))).toHaveLength(0);
		expect(all(".react-loading-skeleton")).toHaveLength(0);
	});
	it("shows the player page's cards in the order they load, under their real names", () => {
		render(h(sketches.PlayerStatsSketch));
		const names = all("h3").map((el) => el.textContent);
		expect(names.slice(0, 6)).toEqual(["Key Performance Stats", "Form", "Seasonal Performance", "Team Performance", "Positional Stats", "Match Results"]);
		expect(names[names.length - 1]).toBe("Captaincies, Awards and Achievements");
	});
	it("leaves devices without the update on the loader they had", () => {
		device.released = false;
		render(h(sketches.Sketch, { as: h("i", { id: "new" }), old: h("i", { id: "old" }) }));
		expect(all("#old")).toHaveLength(1);
		expect(all("#new")).toHaveLength(0);
	});
	it("draws the page that is on its way, not a general one", () => {
		act(() => useNavigationStore.setState({ currentStatsSubPage: "club-stats" }));
		render(h(PageShellSkeleton, { page: "stats" }));
		expect(screen.getByText("Club Stats")).toBeTruthy();
		expect(screen.getByText("Player Tenure")).toBeTruthy();
	});
	it("opens a wrapped with its ticket, and with its first slide where nothing moves", () => {
		render(h(sketches.WrappedSketch, { label: "Loading your season…" }));
		const moving = all("path")[0].getAttribute("d");
		cleanup();
		device.reduced = true;
		__resetMotionLevelForTests();
		render(h(sketches.WrappedSketch, { label: "Loading your season…" }));
		expect(all("path")[0].getAttribute("d")).not.toBe(moving);
		expect(screen.getByRole("status").textContent).toBe("Loading your season…");
	});
});

describe("rubbing the chalk out", () => {
	const chalk = (): HTMLElement => {
		document.body.innerHTML = `<div style="overflow-y:auto"><span id="bone"><span class="chalk"></span></span></div>`;
		all(".chalk")[0].getBoundingClientRect = () => ({ left: 10, top: 20, right: 110, bottom: 40, width: 100, height: 20, x: 10, y: 20, toJSON: () => ({}) }) as DOMRect;
		return all("#bone")[0];
	};
	it("leaves a copy where the chalk was, and fades it", async () => {
		const bone = chalk();
		rubOut(bone, 1200);
		bone.remove();
		await act(async () => void jest.runAllTicks());
		const layer = all(".chalk-rub");
		expect(layer).toHaveLength(1);
		expect(layer[0].getAttribute("aria-hidden")).toBe("true");
		expect((layer[0].firstElementChild as HTMLElement).style.width).toBe("100px");
		await act(async () => void (await jest.advanceTimersByTimeAsync(600)));
		expect(all(".chalk-rub")).toHaveLength(0);
	});
	it("does nothing when the numbers came before any chalk was seen, or when motion is off", async () => {
		rubOut(chalk(), 200);
		device.reduced = true;
		__resetMotionLevelForTests();
		rubOut(chalk(), 1200);
		await act(async () => void jest.runAllTicks());
		expect(all(".chalk-rub")).toHaveLength(0);
	});
});

describe("club information", () => {
	const road = (over: object): void => void render(h(MilestoneRoads, { entries: [{ playerName: N[0], milestone: 100, statType: "Apps", currentValue: 92, ...over }], reached: true } as never));
	it("takes a reached milestone past its flag, and says by how much", () => {
		road({ currentValue: 102 });
		expect(document.body.textContent).toContain("2 past it");
		expect(all(".mo-road-post")).toHaveLength(1);
		const at = (el: HTMLElement): number => parseFloat(el.getAttribute("style")?.match(/([\d.]+)%/)?.[1] ?? "NaN");
		const post = at(all(".mo-road-post")[0]);
		expect(at(all(".mo-road-fill")[0])).toBeGreaterThan(post);
		expect(post).toBeLessThan(100);
	});
	it.each([["Apps", "Appearance"], ["Assists", "Assists"], ["MoMs", "MoM"]])("%s have their own picture", (stat, file) => {
		render(h(StatMark, { stat, size: 20 }));
		expect(all("img")[0].getAttribute("src")).toContain(file);
	});
	it("keeps the ball for goals", () => {
		render(h(StatMark, { stat: "Goals", size: 20 }));
		expect(all("img")).toHaveLength(0);
		expect(all("svg")).toHaveLength(1);
	});
	it("only puts diamonds in the diamond race", () => {
		const rows = N.map((playerName, i) => ({ playerName, count: 7 - i * 2 }));
		const props = { title: "Badges", rows, onPick: () => {} };
		const plain = render(h(BadgeRace, { ...props, playKey: "a" })).container.innerHTML;
		cleanup();
		const gems = render(h(BadgeRace, { ...props, playKey: "b", diamonds: true })).container.innerHTML;
		expect(plain).not.toMatch(/💎|sc-gem|sc-race-gem/);
		expect(gems).not.toBe(plain);
		expect(gems).toMatch(/💎|gem|diamond/i);
	});
	it("puts goals and assists on each squad card", () => {
		render(h(SquadDeal, { players: [{ playerName: N[0], appearances: 20, goals: 11, assists: 1 }, { playerName: N[1], appearances: 9, goals: 0, assists: 0 }], captains: [], playKey: "a" } as never));
		const cards = all(".sc-squad > div");
		expect(cards[0].textContent).toMatch(/11.*goals.*1.*assist/s);
		expect(cards[1].querySelectorAll(".sc-squad-none")).toHaveLength(2);
	});
	it("points to the trophies out of sight until they have all been seen", () => {
		render(h(MoreThisWay, { label: "trophies" } as never, h("div", { className: "overflow-x-auto", "data-testid": "row" })));
		const row = screen.getByTestId("row");
		const button = (name: string): HTMLButtonElement => screen.getByRole("button", { name });
		Object.defineProperties(row, { scrollWidth: { value: 900, configurable: true }, clientWidth: { value: 300, configurable: true } });
		fireEvent.scroll(row);
		expect([button("Earlier trophies").disabled, button("More trophies").disabled]).toEqual([true, false]);
		expect(button("More trophies").dataset.hint).toBe("true");
		row.scrollLeft = 600;
		fireEvent.scroll(row);
		expect([button("Earlier trophies").disabled, button("More trophies").disabled]).toEqual([false, true]);
		expect(button("More trophies").dataset.hint).toBe("false");
	});
});
