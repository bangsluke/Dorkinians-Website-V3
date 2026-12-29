/** @jest-environment jsdom */
import { device, resetDevice } from "../../mocks/motionDom";
import { createElement as h, type ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);
jest.mock("@/lib/motion/seen", () => ({ ...jest.requireActual("@/lib/motion/seen"), claimEntrance: (key: string) => jest.requireActual("../../mocks/motionDom").claimEntrance(key) }));

import DistanceDrive from "@/components/motion/DistanceDrive";
import TitleCards from "@/components/motion/TitleCards";
import TopPlayersShuffle from "@/components/motion/TopPlayersShuffle";
import { WeekBuild } from "@/components/motion/scenes/picks";
import { splitRecordValue } from "@/components/club-info/RecordsSection";
import PlayerBadgeMilestoneGrid, { badgeValueSize } from "@/components/stats/PlayerBadgeMilestoneGrid";
import RecordingsSection from "@/components/stats/RecordingsSection";
import { shortBadgeValue } from "@/lib/badges/badgeTooltip";
import { BADGE_DEFINITIONS } from "@/lib/badges/catalog";
import { cameraAt, carAt, driven, momentAt, nextLandmark, placesAlong } from "@/lib/motion/journey";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { dayAndMonth } from "@/lib/motion/shortDate";
import { tuckedAt, useTuck } from "@/lib/motion/tuck";

const el = (c: unknown, props: Record<string, unknown> = {}, ...kids: unknown[]) => h(c as ComponentType<Record<string, unknown>>, props, ...(kids as never[]));
const wait = async (ms: number): Promise<void> => {
	await act(async () => {
		await jest.advanceTimersByTimeAsync(ms);
	});
};

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(cleanup);

describe("the drive across the map", () => {
	const road = [0, 0, 10, 0, 20, 0, 30, 0, 30, 10, 30, 20, 30, 30];
	it("spaces its places evenly from the start of the road to the end of it", () => {
		const places = placesAlong(road, 13);
		expect(places[0]).toEqual({ x: 0, y: 0 });
		expect(places[12].x).toBeCloseTo(30);
		expect(places[12].y).toBeCloseTo(30);
		for (let i = 1; i < 13; i++) expect(Math.hypot(places[i].x - places[i - 1].x, places[i].y - places[i - 1].y)).toBeLessThan(6.2);
	});
	it("passes each stop at the moment that stop lights up", () => {
		for (const done of [0.25, 0.5, 0.75]) expect(driven(momentAt(done))).toBeCloseTo(done);
		expect([driven(0), driven(1)]).toEqual([0, 1]);
	});
	it("starts with the car in the middle of the picture and ends on the whole map", () => {
		expect(cameraAt({ x: 66, y: 86 }, 0)).toBe("translate(-101.80%, -147.80%) scale(2.300)");
		expect(cameraAt({ x: 42, y: 9 }, 1).replace(/-0\.00/g, "0.00")).toBe("translate(0.00%, 0.00%) scale(1.000)");
	});
	it("keeps the car the right way up, whichever way the road goes", () => {
		expect(carAt({ x: 5, y: 5 }, { x: 0, y: 5 }, { x: 10, y: 5 }, 0.2)).toContain("scale(0.2, 0.2) rotate(0.0deg)");
		expect(carAt({ x: 5, y: 5 }, { x: 10, y: 9 }, { x: 9, y: 0 }, 0.2)).toContain("scale(-0.2, 0.2) rotate(-28.0deg)");
	});
	it("says what the miles are on their way to", () => {
		expect(nextLandmark(300)).toEqual({ name: "the length of the UK", toGo: 300, share: 0.5 });
		expect(nextLandmark(846.4)).toMatchObject({ name: "the length of Europe", toGo: 2565 });
		expect(nextLandmark(300000)).toBeNull();
	});
	it("can be tapped before, during and after without a fault", async () => {
		const { container } = render(el(DistanceDrive, { distance: 846.4, awayGames: 71, mapImage: "/m.svg", mapAlt: "UK Map", comparisonText: "141.1% of the length of the UK", map: "uk", playKey: "a" }));
		const trip = container.querySelector(".mo-trip") as HTMLElement;
		fireEvent.click(trip);
		await wait(6000);
		fireEvent.click(trip);
		expect(container.textContent).toContain("2,565 miles to go");
	});
});

describe("the controls at the top of a team's stats", () => {
	it("tuck away once the page has moved, and come back only at the top", () => {
		expect(tuckedAt(false, 20, 900)).toBe(false);
		expect(tuckedAt(false, 60, 900)).toBe(true);
		expect(tuckedAt(true, 30, 900)).toBe(true);
		expect(tuckedAt(true, 0, 900)).toBe(false);
	});
	it("stay when the page is too short to scroll without them", () => {
		expect(tuckedAt(false, 60, -10)).toBe(false);
	});

	function Page({ on, run = 0 }: { on: boolean; run?: number }) {
		const { tucked, onScrollCapture } = useTuck(on);
		return h("div", { onScrollCapture, "data-testid": "page", "data-tucked": tucked }, h("div", { key: run, className: "flex-1 overflow-y-auto", "data-testid": "body" }));
	}
	const scrollTo = (top: number): void => {
		const body = screen.getByTestId("body");
		Object.defineProperty(body, "scrollHeight", { configurable: true, value: 3000 });
		Object.defineProperty(body, "clientHeight", { configurable: true, value: 600 });
		body.scrollTop = top;
		fireEvent.scroll(body);
	};
	const state = (): string | undefined => screen.getByTestId("page").dataset.tucked;

	it("follow the page as it scrolls down and back up", () => {
		render(h(Page, { on: true }));
		expect(state()).toBe("false");
		scrollTo(200);
		expect(state()).toBe("true");
		scrollTo(0);
		expect(state()).toBe("false");
	});
	it("come back when the stats load again from the top", () => {
		const { rerender } = render(h(Page, { on: true }));
		scrollTo(200);
		rerender(h(Page, { on: true, run: 1 }));
		expect(state()).toBe("false");
	});
	it("never move on a device that has not taken the update", () => {
		render(h(Page, { on: false }));
		scrollTo(200);
		expect(state()).toBe("false");
	});
});

describe("Top 5", () => {
	const five = (first: string) => [first, "Tom Ellery"].map((playerName, i) => ({ playerName, appearances: 20 - i, goals: 9 - i, assists: 3, minutes: 900 }));
	const make = (props: Record<string, unknown>) => el(TopPlayersShuffle, { loading: false, statType: "appearances", skeleton: h("p", {}, "sketch"), playKey: "a", ...props });

	it("goes straight from the countdown to the winner, with nothing else on screen", async () => {
		const { container } = render(make({ players: five("Oscar Pell") }));
		await wait(900);
		expect(container.textContent).not.toMatch(/first place/i);
		expect(container.querySelector(".mo-first-place")).toBeNull();
	});
	it("shows that it is changing at once, and a sketch only if the wait is a long one", async () => {
		const old = five("Oscar Pell");
		const { rerender } = render(make({ players: old }));
		await wait(5000);
		expect(screen.queryByTestId("top5-changing")).toBeNull();
		rerender(make({ players: old, statType: "goals", loading: true }));
		expect(screen.getByTestId("top5-changing").textContent).toContain("Oscar Pell");
		await wait(400);
		expect(screen.getByTestId("top5-changing").textContent).toContain("sketch");
		rerender(make({ players: five("Dan Harwick"), statType: "goals" }));
		expect(screen.queryByTestId("top5-changing")).toBeNull();
		expect(screen.getByText(/Dan Harwick/)).toBeTruthy();
	});
	it("does not wait for ever when the new stat has nobody in it", () => {
		const old = five("Oscar Pell");
		const { rerender } = render(make({ players: old }));
		rerender(make({ players: [], statType: "goals", loading: false }));
		expect(screen.queryByTestId("top5-changing")).toBeNull();
		expect(screen.queryByText(/Oscar Pell/)).toBeNull();
	});
});

it("the best week lists what each part was for, and how many", () => {
	const { container } = render(el(WeekBuild, { week: 12, date: "14 Dec", points: 17, parts: [{ label: "Goals scored", points: 15, count: 3 }, { label: "Minutes played", points: 2, count: 90 }] }));
	expect(Array.from(container.querySelectorAll("li")).map((li) => li.textContent)).toEqual(["Goals scored3+15", "Minutes played90+2"]);
});

describe("big club numbers", () => {
	const cards = [{ label: "Distance Travelled", value: "1.2x to the moon", detail: "miles", scene: "space" }, { label: "Total Cards Cost", value: "£900", detail: "cards", scene: "cards" }];
	it("have sketches that match each number behind it, then clear away", async () => {
		const { container } = render(el(TitleCards, { cards, playKey: "a" }, h("p", {}, "Tiles")));
		await wait(100);
		expect(container.querySelector("[data-scene='space']")?.getAttribute("aria-hidden")).toBe("true");
		await wait(2100);
		expect(container.querySelector("[data-scene='cards']")).not.toBeNull();
		await wait(4000);
		expect(container.querySelector("[data-scene]")).toBeNull();
	});
	it("are only the tiles with reduced motion", async () => {
		device.reduced = true;
		const { container } = render(el(TitleCards, { cards, playKey: "a" }, h("p", {}, "Tiles")));
		await wait(500);
		expect(container.querySelector("[data-scene]")).toBeNull();
	});
});

describe("badges", () => {
	it("shorten their number so it always fits", () => {
		expect([7, 320, 9870, 12240, 20000, 1_450_000].map((n) => shortBadgeValue(n))).toEqual(["7", "320", "9,870", "12.2k", "20k", "1.4m"]);
		expect(shortBadgeValue(1240, "fines_paid")).toBe("£1,240");
		expect(shortBadgeValue(0.0900000001)).toBe("0.09");
		expect(shortBadgeValue(Number.NaN)).toBe("-");
	});
	it("fit at every tier of every badge", () => {
		const room = { "text-[22px]": 22, "text-lg": 18, "text-base": 16, "text-sm": 14, "text-xs": 12 } as Record<string, number>;
		for (const [key, def] of Object.entries(BADGE_DEFINITIONS)) {
			for (const tier of Object.values(def.tiers)) {
				for (const n of [tier.threshold, tier.threshold - 1, tier.threshold * 1.37]) {
					const label = shortBadgeValue(n, key);
					// A bold figure is about 0.6 of its size wide; the badge has 52px across its middle.
					expect({ key, label, wide: label.length * 0.6 * room[badgeValueSize(label)] <= 52 }).toEqual({ key, label, wide: true });
				}
			}
		}
	});
	it("put the target underneath, not inside", () => {
		const { container } = render(
			el(PlayerBadgeMilestoneGrid, {
				earned: [{ badgeId: "1", badgeKey: "minutes_machine", badgeName: "Minutes Machine", badgeCategory: "appearances", tier: "gold", description: "", earnedDate: null }],
				progress: [{ badgeKey: "minutes_machine", badgeName: "Minutes Machine", nextTier: "diamond", currentValue: 12240, targetValue: 20000, progressPercent: 61, remaining: 7760 }],
			}),
		);
		const card = Array.from(container.querySelectorAll(".mo-badge")).find((b) => b.textContent?.includes("Minutes Machine"));
		expect(card?.querySelector(".mo-badge-value")?.textContent).toBe("12.2k");
		expect(card?.textContent).toContain("7,760 to diamond");
	});
});

describe("records on their plaques", () => {
	it("keep the number big and put what it counts underneath", () => {
		expect(splitRecordValue("10 goals conceded")).toEqual({ value: "10", unit: "goals conceded" });
		expect(splitRecordValue("1,234 mins")).toEqual({ value: "1,234", unit: "mins" });
		expect(splitRecordValue("92.5%")).toEqual({ value: "92.5%", unit: null });
		expect(splitRecordValue("8-0")).toEqual({ value: "8-0", unit: null });
	});
});

it("a week's date is short enough for its box", () => {
	expect(["Sat, 5 Dec 2026", "W/C 13 Sept 2026", "(W/C 04 Oct)", "", undefined].map(dayAndMonth)).toEqual(["5 Dec", "13 Sep", "4 Oct", "", ""]);
});

describe("recordings", () => {
	const fixtures = ["2026/27", "2025/26", "2025/26"].map((season, i) => ({ fixtureId: String(i), season, date: "2026-10-10", opposition: "Oxted", team: "2nd XI", homeOrAway: "Home", compType: "League", result: "W", goalsScored: 2, goalsConceded: 1, veoLink: "https://example.com" }));
	const make = () => el(RecordingsSection, { id: "r", title: "Team Recordings", subtitle: "s", fixtures, enableSeasonFilter: true, testIdPrefix: "team-recording" });
	it("offer every season as a button, and show the one chosen", () => {
		render(make());
		const group = screen.getByTestId("team-recording-season-filter");
		expect(Array.from(group.querySelectorAll("button")).map((b) => b.textContent)).toEqual(["All 3", "2026/27 1", "2025/26 2"]);
		fireEvent.click(group.querySelectorAll("button")[2]);
		expect(group.querySelectorAll("button")[2].getAttribute("aria-pressed")).toBe("true");
		expect(document.querySelectorAll("#r tbody tr")).toHaveLength(2);
	});
	it("keep their drop-down on a device that has not taken the update", () => {
		device.released = false;
		render(make());
		expect(screen.getByTestId("team-recording-season-filter").tagName).toBe("BUTTON");
	});
});
