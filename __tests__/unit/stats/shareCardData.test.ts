import { awards, badges, comparison, filterSummary, form, keyPerformance, match, MAX_ROWS, opponents, partnerships, seasons, streaks, teams } from "@/lib/share/cardData";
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
		// The season card ignores the season filter, so it must not claim to cover one season
		expect(filterSummary({ ...everything, timeRange: { type: "season", seasons: ["2024/25"] }, location: ["Home"] }, "seasons")).toBe("All seasons · Home games");
	});

	it("puts the highest, then rarest, badges first", () => {
		const earned = [
			{ badgeKey: "a", badgeName: "Common gold", tier: "gold" },
			{ badgeKey: "b", badgeName: "Rare gold", tier: "gold" },
			{ badgeKey: "c", badgeName: "Diamond", tier: "diamond" },
			...Array.from({ length: 6 }, (_, i) => ({ badgeKey: `d${i}`, badgeName: `Bronze ${i}`, tier: "bronze" })),
		];
		const card = badges({ earned, achieverCountsByBadgeKey: { a: 90, b: 3 } });
		if (card?.kind !== "list") throw new Error("expected list");
		expect(card.tiles.map((tile) => tile.value)).toEqual(["9", "Diamond"]);
		expect(card.rows.slice(0, 3).map((row) => row.title)).toEqual(["Diamond", "Rare gold", "Common gold"]);
		expect(card.hidden).toBe(3);
	});

	it("ranks partnerships by win rate and leaves out small samples", () => {
		const card = partnerships({ partnershipsTopJson: JSON.stringify([{ name: "A", winRate: 50, matches: 20 }, { name: "B", winRate: 66.67, matches: 6 }, { name: "C", winRate: 100, matches: 4 }]) });
		if (card?.kind !== "list") throw new Error("expected list");
		expect(card.rows).toEqual([{ title: "1. B", detail: "66.7% won · 6 games" }, { title: "2. A", detail: "50% won · 20 games" }]);
		expect(partnerships({ partnershipsTopJson: "not json" })).toBeNull();
	});

	it("marks the better player only when the printed numbers differ", () => {
		const card = comparison(["A", "B"], { appearances: 10, allGoalsScored: 3, gamesPercentWon: 50.2 }, { appearances: 12, allGoalsScored: 1, gamesPercentWon: 49.8 });
		if (card?.kind !== "versus") throw new Error("expected versus");
		const row = (label: string) => card.rows.find((entry) => entry.label === label);
		expect(row("Appearances")?.better).toBe(1);
		expect(row("Goals")?.better).toBe(0);
		expect(row("Games won")).toEqual({ label: "Games won", values: ["50%", "50%"], better: null });
		expect(row("Saves")).toBeUndefined();
	});

	it("shows a current streak only when the filters reach today", () => {
		const data = { allTimeBestWinStreak: 7, currentWinStreak: 2, allTimeBestAssistStreak: 0 };
		expect(streaks(data, everything)).toEqual({ kind: "tiles", tiles: [{ label: "Wins", value: "7", note: "Now: 2" }] });
		expect(streaks(data, { timeRange: { type: "season", seasons: ["2023/24"] } })).toEqual({ kind: "tiles", tiles: [{ label: "Wins", value: "7" }] });
	});

	it("lists the most played opponents first", () => {
		const card = opponents([{ opposition: "Once", games: 1, wins: 1, draws: 0, losses: 0 }, { opposition: "Often", games: 9, wins: 4, draws: 2, losses: 3 }]);
		if (card?.kind !== "list") throw new Error("expected list");
		expect(card.rows).toEqual([{ title: "Often", detail: "9 games · W4 D2 L3" }, { title: "Once", detail: "1 game · W1 D0 L0" }]);
	});

	it("counts penalties for each team and ignores the team filter", () => {
		const card = teams([{ team: "1st XI", appearances: 3, goals: 1, penaltiesScored: 2 }, { team: "2nd XI", appearances: 0 }]);
		if (card?.kind !== "bars") throw new Error("expected bars");
		expect(card.bars).toEqual([{ label: "1st XI", value: 3, secondary: 3 }]);
		expect(filterSummary({ ...everything, teams: ["1st XI"] }, "teams")).toBe("All time · All teams");
	});

	it("describes a single match from the club's side", () => {
		const card = match({ date: "2024-10-12", opposition: "Epsom", homeOrAway: "Away", result: "L", compType: "League", team: "3rd XI", goalsFor: 1, goalsAgainst: 4, position: "MID", matchRating: 7, goals: 0, penaltiesScored: 1, minutes: 90, mom: 1 });
		if (card?.kind !== "tiles") throw new Error("expected tiles");
		expect(card.headline).toBe("Lost 1-4 v Epsom");
		const cupTie = match({ result: "W", goalsFor: 1, goalsAgainst: 1, opposition: "Oxted" });
		expect(cupTie?.kind === "tiles" && cupTie.headline).toBe("Won 1-1 on pens v Oxted");
		expect(card.summary).toBe("Sat, 12 Oct 2024 · 3rd XI · Away · League");
		expect(card.tiles.slice(0, 2)).toEqual([{ label: "Match rating", value: "7.0" }, { label: "Goals", value: "1" }]);
		expect(card.tiles.map((tile) => tile.label)).toContain("Man of the match");
	});

	it("gives none of the newer cards when there is nothing to show", () => {
		expect([badges({ earned: [] }), partnerships({}), comparison(["A", "B"], { appearances: 1 }, {}), streaks({}, {}), opponents([]), teams([]), match(null)]).toEqual(Array(7).fill(null));
	});

	it("escapes names in the image address", () => {
		expect(new URL(shareImageUrl("form", "story", "O'Neil & Sons", {}), "http://x").searchParams.get("player")).toBe("O'Neil & Sons");
	});
});
