/** @jest-environment jsdom */
import { resetDevice } from "../../mocks/motionDom";
import { createElement as h } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/features/appVersionGate", () => jest.requireActual("../../mocks/motionDom").gate);
jest.mock("@/lib/motion/seen", () => ({ ...jest.requireActual("@/lib/motion/seen"), claimEntrance: (key: string) => jest.requireActual("../../mocks/motionDom").claimEntrance(key) }));

import FormBoxes from "@/components/motion/FormBoxes";
import SeasonStrips from "@/components/motion/SeasonStrips";
import { BroadcastScore, SeasonTiles } from "@/components/motion/scenes/league";
import { __resetMotionLevelForTests } from "@/lib/motion/preference";
import { groupSeasonGames } from "@/lib/stats/seasonGames";
import { formatRecordingScore } from "@/lib/utils/recordingsDisplay";
import { pensScore, pensSentence, pensText, summaryWithPens, withPens } from "@/lib/utils/shootout";

beforeEach(() => {
	resetDevice();
	__resetMotionLevelForTests();
});
afterEach(cleanup);

const WON = { result: "W", ours: 1, theirs: 1, status: "Won on Pens (4-3)" };

describe("games settled on penalties", () => {
	it("puts our shootout score first, however the sheet has it", () => {
		expect(pensScore("W", "Won on Pens (4-3)")).toBe("4-3");
		expect(pensScore("W", "Won on Pens (1-3)")).toBe("3-1");
		expect(pensScore("W", "Win on Pens 7-6")).toBe("7-6");
		expect(pensScore("L", "Lost on Pens (10-9)")).toBe("9-10");
		expect(pensScore("L", "Lost on Pens (4 -3)")).toBe("3-4");
		expect(pensScore("L", "Lost on Pens (2-3)")).toBe("2-3");
		for (const status of ["Loss on Pens", "AET", "1-1 FT", "DH. 1st Game 2-0 Win. 2nd Game 2-0 Loss.", null, undefined]) expect(pensScore("L", status)).toBe("");
	});
	it("says so without a shootout score, and only for level games with a winner", () => {
		expect(withPens("W 1-1", WON)).toBe("W 1-1 (4-3 pens)");
		expect(pensText({ result: "L", ours: 0, theirs: 0, status: "Loss on Pens" })).toBe("pens");
		expect(pensSentence({ result: "L", ours: 0, theirs: 0 })).toBe("Lost on pens");
		expect(withPens("D 1-1", { ...WON, result: "D" })).toBe("D 1-1");
		expect(withPens("W 2-1", { ...WON, ours: 2 })).toBe("W 2-1");
		expect(withPens("W 0-0", { result: "W", ours: null, theirs: null })).toBe("W 0-0");
	});
	it("adds it to a result that is already written out", () => {
		expect(summaryWithPens("W 2-2", "W", "Won on Pens (5-4)")).toBe("W 2-2 (5-4 pens)");
		expect(summaryWithPens("L 1-1", null, null)).toBe("L 1-1 (pens)");
		expect(summaryWithPens("W 2-3", "W", "AET")).toBe("W 2-3");
		expect(summaryWithPens("", "W", "")).toBeNull();
		expect(formatRecordingScore("W", 0, 0, "Won on Pens (4-3)")).toBe("W 0-0 (4-3 pens)");
	});
	it("is on the latest result, the season's tiles, the season cards and the last ten games", () => {
		render(h(BroadcastScore, { team: "1s", opposition: "Oxted", ours: 1, theirs: 1, result: "W", status: WON.status, scorers: "", playKey: "a" }));
		expect(screen.getByText("WON 4-3 ON PENS")).toBeTruthy();
		cleanup();
		render(h(BroadcastScore, { team: "1s", opposition: "Oxted", ours: 1, theirs: 1, result: "D", scorers: "", playKey: "b" }));
		expect(screen.getByText("DRAW")).toBeTruthy();
		cleanup();

		const game = { fixtureId: "f", opposition: "Oxted", dorkiniansGoals: 1, conceded: 1 };
		render(h(SeasonTiles, { games: [{ ...game, result: "W", status: WON.status }, { ...game, result: "D" }], playKey: "c", onPick: () => {} }));
		expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["W1-1pens", "D1-1"]);
		expect(screen.getByLabelText("Won 1-1, 4-3 pens, against Oxted, show this game")).toBeTruthy();
		cleanup();

		const seasons = groupSeasonGames([{ season: "2026/27", id: "x", date: "2026-12-05", homeOrAway: "Home", opposition: "Oxted", result: "L", status: "Lost on Pens (4-3)", scored: 1, conceded: 1, rating: 7, goals: 0 }]);
		render(h(SeasonStrips, { seasons, playKey: "d", onAll: () => {} }));
		fireEvent.click(screen.getAllByRole("button")[0]);
		expect(screen.getByText("Lost 3-4 on pens")).toBeTruthy();
		cleanup();

		render(h(FormBoxes, { boxes: [{ result: "W", status: WON.status, opposition: "Oxted", homeOrAway: "Home", compType: "Cup", goalsScored: 1, goalsConceded: 1, colour: "res-W" }], open: true, playKey: "e", boxProps: () => ({ ref: () => {} }) }));
		expect(screen.getByText("4-3 pens, Home, Cup")).toBeTruthy();
	});
});
