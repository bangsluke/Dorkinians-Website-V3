/** @jest-environment jsdom */
import fs from "node:fs";
import path from "node:path";
import { device, resetDevice } from "../../mocks/motionDom";
import { createElement as h } from "react";
import { act, cleanup, render } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);

import Reveal from "@/components/motion/Reveal";
import RecordingsSection from "@/components/stats/RecordingsSection";
import { TopFiveRows } from "@/components/skeletons/Sketches";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { chalkLeft, chalkUp, RUB_MS, rubOut } from "@/lib/motion/rubOut";
import type { RecordingFixture } from "@/lib/utils/recordingsDisplay";

const read = (file: string): string => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const house = read("app/house.css");
const all = (selector: string): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>(selector));
const place = (el: Element, left: number, top: number, width: number, height: number): void => {
	el.getBoundingClientRect = () => ({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
};

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
	document.body.innerHTML = "";
});
afterEach(() => {
	cleanup();
	jest.advanceTimersByTime(1000);
});

describe("chalk and the real thing never share the screen", () => {
	const setUp = (after = ""): { bone: HTMLElement; under: HTMLElement; held: Element[] } => {
		document.body.innerHTML = `<div id="page" style="overflow-y:auto"><span id="bone"><span class="chalk"></span></span><p id="under">12</p><p id="beside">Title</p>${after}</div>`;
		place(all("#page")[0], 0, 0, 390, 800);
		place(all("#bone .chalk")[0], 10, 100, 200, 40);
		place(all("#under")[0], 10, 100, 200, 40);
		place(all("#beside")[0], 10, 20, 200, 30);
		const held: Element[] = [];
		for (const id of ["#under", "#beside"]) {
			const el = all(id)[0];
			const real = el.animate.bind(el);
			el.animate = ((...args: Parameters<Element["animate"]>) => {
				held.push(el);
				return real(...args);
			}) as Element["animate"];
		}
		return { bone: all("#bone")[0], under: all("#under")[0], held };
	};

	it("holds back what is under the chalk, and leaves a heading beside it alone", async () => {
		const { bone, under, held } = setUp();
		rubOut(bone, 1200);
		bone.remove();
		await act(async () => void jest.runAllTicks());
		expect(held).toEqual([under]);
	});

	it("rubs the chalk out where it was, full size, even when the page moves as it goes", async () => {
		const { bone } = setUp();
		const real = Element.prototype.getBoundingClientRect;
		// What scrolls has moved down 68px since the chalk was measured
		Element.prototype.getBoundingClientRect = function (this: Element) {
			return this.className === "chalk-rub" ? ({ left: 0, top: 68 } as DOMRect) : real.call(this);
		};
		rubOut(bone, 1200);
		bone.remove();
		place(all("#page")[0], 0, 68, 390, 740);
		await act(async () => void jest.runAllTicks());
		Element.prototype.getBoundingClientRect = real;
		const layer = all(".chalk-rub")[0];
		const copy = layer.firstElementChild as HTMLElement;
		const shift = (layer.style as unknown as { translate: string }).translate.split(" ").map(parseFloat);
		expect(68 + shift[1] + parseFloat(copy.style.top)).toBe(100);
		// The layer has no width of its own, so any limit on the copy would squash it to nothing
		expect([copy.style.width, copy.style.maxWidth]).toEqual(["200px", "none"]);
		await act(async () => void (await jest.advanceTimersByTimeAsync(600)));
		expect(all("#page")[0].style.position).toBe("");
	});

	it("rubs it out where it was seen, not where it was pushed to by what loaded", async () => {
		const { bone } = setUp();
		const down = chalkUp(bone);
		await act(async () => void (await jest.advanceTimersByTimeAsync(1200)));
		place(all("#bone .chalk")[0], 10, 168, 200, 40);
		down();
		bone.remove();
		await act(async () => void jest.runAllTicks());
		expect((all(".chalk-rub .chalk")[0]).style.top).toBe("100px");
	});

	it("stops looking once there is no chalk left", async () => {
		const { bone } = setUp();
		const measured = jest.spyOn(all("#bone .chalk")[0], "getBoundingClientRect");
		chalkUp(bone)();
		await act(async () => void (await jest.advanceTimersByTimeAsync(1000)));
		expect(measured).not.toHaveBeenCalled();
	});

	it("leaves chalk alone when the next loader draws the same thing in the same place", async () => {
		const { bone } = setUp(`<i class="chalk" id="next"></i>`);
		place(all("#next")[0], 10, 100, 200, 40);
		rubOut(bone, 1200);
		bone.remove();
		await act(async () => void jest.runAllTicks());
		expect(all(".chalk-rub")).toHaveLength(0);
		expect(all("#next")[0].style.animationDelay).toBe("-1.2s");
	});

	it("starts an entrance only once the chalk has gone", async () => {
		await act(async () => void (await jest.advanceTimersByTimeAsync(1000)));
		expect(chalkLeft()).toBe(0);
		const { bone } = setUp();
		rubOut(bone, 1200);
		expect(chalkLeft()).toBeGreaterThan(0);
		expect(chalkLeft()).toBeLessThanOrEqual(RUB_MS);
	});

	it("has every entrance ask first", () => {
		expect(read("components/motion/Reveal.tsx")).toMatch(/const chalk = chalkLeft\(\);\s*if \(chalk > 0\) \{\s*go\("armed"\)/);
		device.reduced = true;
		__resetMotionLevelForTests();
		render(h(Reveal, { playKey: "sweep", children: "7" }));
		expect(all("[data-mo]")[0].dataset.mo).toBe("done");
	});
});

describe("recordings", () => {
	const fixture = { id: "f1", date: "2026-10-03", season: "2026/27", team: "3rd XI", opposition: "Leatherhead Town Reserves", homeOrAway: "Home", compType: "League", competition: "League", result: "W", dorkiniansGoals: 3, conceded: 1, veoLink: "https://example.com/a" } as unknown as RecordingFixture;
	const show = (): void => void render(h(RecordingsSection, { id: "r", title: "Recordings", subtitle: "", fixtures: [fixture], testIdPrefix: "r" }));
	it("gives the whole opponent name and a short button in one table", () => {
		show();
		expect(all(".rec-table")).toHaveLength(1);
		expect(all(".rec-table")[0].textContent).toContain("Leatherhead Town Reserves");
		expect(all(".rec-go")[0].textContent).toBe("WATCH");
		expect(all(".rec-table .truncate")).toHaveLength(0);
	});
});

it("draws a top five of five rows with room for its button, and a pop-up without one", () => {
	render(h(TopFiveRows, {}));
	const five = document.body.querySelectorAll(".border-green-500").length;
	cleanup();
	render(h(TopFiveRows, { count: 12, more: false }));
	expect([five, document.body.querySelectorAll(".border-green-500").length]).toEqual([5, 12]);
});

it("never says there are no rankings before they have been asked for", () => {
	const page = read("components/totw/PlayersOfMonth.tsx");
	expect(page).toContain("setMonthAnswered(`${selectedSeason}|${selectedMonth}`)");
	expect(page).toMatch(/appConfig\.forceSkeletonView \|\| \(monthWaiting && !monthRankingsChanging\) \|\| seasonWaiting/);
});

describe("one style, nothing cut off", () => {
	it("runs the player page in one column on a tablet, where two would squash the charts", () => {
		expect(read("app/globals.css")).toMatch(/min-width: 768px\) and \(max-width: 1023px\)[^}]*\.player-stats-masonry/);
	});
	it.each([
		["components/stats/StatsNavigationMenu.tsx", "pop-title"],
		["components/stats/StatsNavigationMenu.tsx", "pop-scrim"],
		["components/modals/DataPrivacyModal.tsx", "pop-title"],
		["components/modals/FeedbackModal.tsx", "pop-title"],
		["components/stats/share/ShareStatsButton.tsx", "pop-title"],
		["components/stats/TopPlayersModal.tsx", "pop-close"],
		["components/motion/BadgeFlip.tsx", "pop-close"],
		["components/filters/FilterSidebar.tsx", "pop-x"],
		["components/totw/PlayersOfMonth.tsx", "pom-chev"],
		["components/stats/Comparison.tsx", "pick-clear"],
	])("%s wears .%s", (file, name) => {
		expect(read(file)).toContain(name);
		expect(house).toContain(`.${name}`);
	});
	it("lets a long choice in a drop-down wrap", () => {
		expect(house).toMatch(/\.dark-dropdown-option \.truncate \{[^}]*white-space: normal/);
	});
	it("keeps notes and fixed bars solid, so nothing shows through them", () => {
		expect(house).toMatch(/--tooltip-bg: #[0-9a-f]{6};/);
		expect(house).toMatch(/\.mo-jump \{ background: #[0-9a-f]{6}; \}/);
	});
	it("keeps a player's rating note on the screen", () => {
		expect(read("components/club-info/FixtureExpandedDetails.tsx")).toContain("useKeepInViewport(tooltipRef");
	});
	it("puts the swipe hint clear of the page, without blocking it", () => {
		const page = read("components/stats/StatsContainer.tsx");
		expect(page).toContain("createPortal(");
		expect(page).toContain("bottom-28");
	});
});
