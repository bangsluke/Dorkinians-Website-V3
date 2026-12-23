import { awards, filterSummary, form, keyPerformance, MAX_ROWS, seasons } from "@/lib/share/cardData";
import { shareImageUrl } from "@/lib/share/cards";

const everything = { timeRange: { type: "allTime" }, location: ["Home", "Away"], opposition: { mode: "all" }, competition: { mode: "types", types: ["League", "Cup", "Friendly"] }, result: ["Win", "Draw", "Loss"], position: ["GK", "DEF", "MID", "FWD"] };

describe("share card data", () => {
	it("shows goalkeeper numbers only to players who mostly keep goal", () => {
		const labels = (player: Record<string, number>) => {
			const card = keyPerformance({ appearances: 10, ...player });
			return card?.kind === "tiles" ? card.tiles.map((tile) => tile.label) : [];
		};
		expect(labels({ gk: 8, def: 2 })).toContain("Saves");
		expect(labels({ gk: 2, def: 8 })).toContain("Goals");
		expect(labels({ gk: 2, def: 8 })).not.toContain("Saves");
	});

	it("counts penalties as goals each season and says how many seasons are missing", () => {
		const rows = Array.from({ length: 12 }, (_, i) => ({ season: `20${10 + i}/${11 + i}`, appearances: 5, goals: 2, penaltiesScored: 1 }));
		const card = seasons(rows);
		if (card?.kind !== "bars") throw new Error("expected bars");
		expect(card.bars).toHaveLength(10);
		expect(card.hidden).toBe(2);
		expect(card.bars[0]).toEqual({ label: "12/13", value: 5, secondary: 3 });
	});

	it("orders form oldest first and averages it", () => {
		const card = form([{ displayScore: 8, result: "W" }, { displayScore: 6, result: "L" }]);
		if (card?.kind !== "form") throw new Error("expected form");
		expect(card.average).toBe("7.0");
		expect(card.matches.map((match) => match.result)).toEqual(["L", "W"]);
	});

	it("limits a long honours list and reports the rest", () => {
		const card = awards({ totwCount: 3 }, Array.from({ length: 9 }, () => ({ season: "2024/25", awardName: "Top scorer" })), []);
		if (card?.kind !== "list") throw new Error("expected list");
		expect(card.rows).toHaveLength(MAX_ROWS);
		expect(card.hidden).toBe(3);
	});

	it("does not repeat the word captain", () => {
		const card = awards({}, [], [{ season: "2026/27", team: "6th XI Captain" }, { season: "2025/26", team: "5th XI" }]);
		if (card?.kind !== "list") throw new Error("expected list");
		expect(card.rows.map((row) => row.title)).toEqual(["6th XI Captain", "5th XI Captain"]);
	});

	it("gives no card when there is nothing to show", () => {
		expect([keyPerformance({ appearances: 0 }), seasons([]), form([]), awards({}, [], [])]).toEqual([null, null, null, null]);
	});

	it("says which games the card covers", () => {
		expect(filterSummary(everything, "form")).toBe("All time");
		expect(filterSummary({ ...everything, timeRange: { type: "season", seasons: ["2024/25"] }, location: ["Home"], result: ["Win"] }, "form")).toBe("2024/25 · Home games · Wins");
		expect(filterSummary({ ...everything, location: ["Home"] }, "awards")).toBe("All time");
	});

	it("escapes names in the image address", () => {
		expect(new URL(shareImageUrl("form", "story", "O'Neil & Sons", {}), "http://x").searchParams.get("player")).toBe("O'Neil & Sons");
	});
});
