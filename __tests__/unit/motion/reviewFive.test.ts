/** @jest-environment jsdom */
import { resetDevice } from "../../mocks/motionDom";
import fs from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);
jest.mock("@/lib/motion/seen", () => ({ ...jest.requireActual("@/lib/motion/seen"), claimEntrance: (key: string) => jest.requireActual("../../mocks/motionDom").claimEntrance(key) }));

import { LineupRunsOut, nameWidth } from "@/components/motion/scenes/match";
import { PointsBar } from "@/components/motion/scenes/week";
import { linesFor } from "@/components/totw/PodiumViews";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { calculateFTPBreakdown, POINTS_WORTH, pointsBySource, type MatchDetailForFTP } from "@/lib/utils/fantasyPoints";

const read = (file: string): string => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const working = (stat: string, games: MatchDetailForFTP[]): string | undefined => pointsBySource(games).find((l) => l.stat === stat)?.working;

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(cleanup);

describe("points breakdown", () => {
	it("shows the sum behind each line", () => {
		expect(working("Goals scored", [{ class: "MID", min: 90, goals: 3, penaltiesScored: 1 }])).toBe("4 × 5 points");
		expect(working("Yellow Cards", [{ class: "DEF", min: 90, yellowCards: 1 }])).toBe("1 × -1 point");
		expect(working("Minutes played", [{ class: "MID", min: 90 }, { class: "MID", min: 60 }, { class: "MID", min: 20 }])).toBe("2 games of 60+ minutes × 2 points, 1 shorter × 1 point");
		expect(working("Minutes played", [{ class: "MID", min: 20 }])).toBe("1 shorter × 1 point");
	});
	it("splits a sum by position when it paid differently", () => {
		expect(working("Goals scored", [{ class: "FWD", min: 90, goals: 2 }, { class: "DEF", min: 90, goals: 1 }])).toBe("2 × 4 points up front, 1 × 6 points in defence");
		expect(working("Goals scored", [{ class: "GK", goals: 1 }, { class: "DEF", goals: 1 }, { class: "MID", goals: 1 }])).toBe("2 × 6 points in goal or in defence, 1 × 5 points in midfield");
	});
	it("says how saves and goals conceded are counted, as they do not divide evenly", () => {
		expect(working("Saves", [{ class: "GK", min: 90, saves: 7 }, { class: "GK", min: 90, saves: 2 }])).toBe("9 saves, 1 point for every 3 in a game");
		expect(working("Goals Conceded", [{ class: "DEF", min: 90, conceded: 5 }])).toBe("5 conceded, -1 for every 2 in a game");
	});
	it("ends on the official score, even when it was settled by hand", () => {
		const lines = linesFor([{ class: "MID", min: 90, goals: 1 }], 9);
		render(h(PointsBar, { lines, playKey: "a" }));
		expect(screen.getByTestId("points-total").querySelector("b")?.textContent).toBe("9");
		fireEvent.click(screen.getByRole("button", { name: /^Other, / }));
		expect(screen.getByText("Brings it to the official score")).toBeTruthy();
	});
	it("lists what everything is worth exactly as it is counted", () => {
		const games: Record<string, MatchDetailForFTP> = {
			"60 minutes or more": { min: 60 }, "Under 60 minutes": { min: 59 }, Goal: { goals: 1 }, Assist: { assists: 1 }, "Clean sheet": { cleanSheets: 1 }, "Man of the Match": { mom: true }, "Every 3 saves": { saves: 3 },
			"Penalty saved": { penaltiesSaved: 1 }, "Every 2 conceded": { conceded: 2 }, "Yellow card": { yellowCards: 1 }, "Red card": { redCards: 1 }, "Own goal": { ownGoals: 1 }, "Penalty missed": { penaltiesMissed: 1 },
		};
		const points = (what: string, position: string): number => calculateFTPBreakdown({ ...games[what], class: position }).reduce((sum, l) => sum + l.points, 0);
		expect(POINTS_WORTH.map((w) => w.what).sort()).toEqual(Object.keys(games).sort());
		for (const w of POINTS_WORTH) expect([w.what, points(w.what, "GK"), points(w.what, "DEF"), points(w.what, "MID"), points(w.what, "FWD")]).toEqual([w.what, w.back, w.back, w.mid, w.front]);
	});
});

describe("line-ups", () => {
	const player = { goals: 0, assists: 0, rating: "7.0", ratingStyle: {} };
	it("wears the Team of the Week kits, with the goalkeeper in their own", () => {
		render(h(LineupRunsOut, { playKey: "a", rows: [[{ ...player, name: "Oscar Pell", shortName: "Pell", keeper: false }], [{ ...player, name: "Luke Bangs", shortName: "Bangs", keeper: true }]], onPick: () => {}, testId: "t", renderPick: () => null }));
		const kits = Array.from(document.querySelectorAll("img")).map((i) => i.getAttribute("src"));
		expect(kits).toEqual(["/totw-images/kit-small.webp", "/totw-images/keeper-kit-small.webp"]);
		for (const kit of kits) expect(fs.existsSync(path.join(process.cwd(), "public", kit as string))).toBe(true);
	});
	it("keeps every name on one line, with smaller letters the longer it is", () => {
		expect(nameWidth("Harwick-Tansley")).toBeGreaterThan(nameWidth("Pell") * 2);
		const rule = /\.sc-lineup-name > span \{[^}]*\}/.exec(read("app/scenes.css"))?.[0] ?? "";
		expect(rule).toContain("white-space: nowrap");
		expect(rule).toContain("var(--ems)");
	});
});

describe("nothing moves the page sideways", () => {
	it("keeps the page and the rows that slide in to their own width", () => {
		expect(read("app/page.tsx")).toMatch(/desktop-content-cap h-full overflow-y-auto overflow-x-hidden/);
		expect(read("app/choose.css")).toMatch(/\.pk-ranks, \.pk-points \{ overflow-x: clip; \}/);
	});
});

describe("previous ten weeks", () => {
	it("shows each score as it is, with nothing flapping over", () => {
		expect(read("components/totw/TeamOfTheWeek.tsx")).not.toMatch(/FlapScore|flapEnd/);
		expect(read("app/scenes.css")).not.toContain(".sc-flap");
	});
});
