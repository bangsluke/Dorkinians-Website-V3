import { findDorkiniansRow } from "@/lib/league/dorkiniansRow";
import { awards, badges, clubPartnerships, clubTeams, comparison, filterSummary, form, keyPerformance, match, MAX_ROWS, opponents, partnerships, results, seasonFinish, seasons, streaks, teams, teamSeasons, teamStreaks, teamSummary, topPlayers, weekendRoundUp } from "@/lib/share/cardData";
import { cardKind, cardsFor, SHARE_CARDS, shareImageUrl } from "@/lib/share/cards";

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
		expect(card.details).toBe("Sat, 12 Oct 2024 · 3rd XI · Away · League");
		expect(card.tiles.slice(1, 3)).toEqual([{ label: "Match rating", value: "7.0" }, { label: "Goals", value: "1" }]);
		expect(card.tiles.map((tile) => tile.label)).toContain("Man of the match");
	});

	it("gives none of the newer cards when there is nothing to show", () => {
		expect([badges({ earned: [] }), partnerships({}), comparison(["A", "B"], { appearances: 1 }, {}), streaks({}, {}), opponents([]), teams([]), match(null)]).toEqual(Array(7).fill(null));
	});

	it("escapes names in the image address", () => {
		expect(new URL(shareImageUrl("form", "story", "O'Neil & Sons", {}), "http://x").searchParams.get("player")).toBe("O'Neil & Sons");
	});
});

describe("team and club share cards", () => {
	it("offers each page its own cards", () => {
		expect(cardsFor("team")).toHaveLength(6);
		expect(cardsFor("club")).toHaveLength(6);
		expect(cardsFor("player").some((card) => cardKind(card.id) !== "player" || card.id === "comparison")).toBe(false);
		expect(cardsFor("player").length + 13).toBe(SHARE_CARDS.length);
	});

	it("names the team in the address and nothing for the club", () => {
		const params = (url: string) => new URL(url, "http://x").searchParams;
		expect(params(shareImageUrl("team-form", "story", "1st XI", {})).get("team")).toBe("1st XI");
		expect(params(shareImageUrl("club-numbers", "story", "Dorkinians FC", {})).toString()).not.toContain("Dorkinians");
		expect(params(shareImageUrl("club-top-players", "story", "", {}, { stat: "goals" })).get("stat")).toBe("goals");
	});

	it("draws nothing for a team without games", () => {
		expect(teamSummary({ gamesPlayed: 0 })).toBeNull();
		expect(results([{ result: "", opposition: "Next week" }])).toBeNull();
		expect(clubTeams([{ team: "8th XI", data: { gamesPlayed: 0 } }])).toBeNull();
		expect(teamStreaks(undefined, {})).toBeNull();
	});

	it("keeps the top five, counts penalties as goals and leaves out players on zero", () => {
		const card = topPlayers([{ playerName: "A", goals: 1300, penaltiesScored: 4, appearances: 9 }, { playerName: "B", goals: 1, appearances: 1 }, { playerName: "C", goals: 0, appearances: 30 }], "goals");
		if (card?.kind !== "list") throw new Error("expected list");
		expect(card.rows).toEqual([
			{ title: "1. A", detail: "1,304", sub: "in 9 games" },
			{ title: "2. B", detail: "1", sub: "in 1 game" },
		]);
		expect(topPlayers(Array.from({ length: 9 }, () => ({ playerName: "A", assists: 1 })), "assists")).toMatchObject({ rows: { length: 5 } });
	});

	it("lists results newest first, skips unplayed games and marks shootouts", () => {
		const card = results([
			{ result: "", opposition: "Unplayed" },
			{ result: "W", team: "1st XI", opposition: "Old Boys", goalsScored: 2, goalsConceded: 2, date: "2026-12-19", homeOrAway: "Home", compType: "Cup" },
			{ result: "L", opposition: "Rovers", goalsScored: 0, goalsConceded: 1, date: "2026-12-12" },
		]);
		if (card?.kind !== "results") throw new Error("expected results");
		expect(card.headline).toBe("Won 1 · Drew 0 · Lost 1");
		expect(card.rows[0]).toEqual({ result: "W", title: "1st XI v Old Boys", detail: "Home · Cup · 19 Dec 2026", score: "2-2 on pens" });
		expect(card.rows[1]).toMatchObject({ title: "Rovers", score: "0-1" });
	});

	it("rounds up only the latest weekend, Saturday and Sunday together", () => {
		const game = (date: string, team: string) => ({ date, team, opposition: "Rovers", result: "W", goalsScored: 1, goalsConceded: 0 });
		const card = weekendRoundUp([game("2026-12-12", "1st XI"), game("2026-12-05", "2nd XI"), game("2026-12-13", "3rd XI"), game("2026-12-16", "4th XI")]);
		if (card?.kind !== "results") throw new Error("expected results");
		expect(card.rows.map((row) => row.title)).toEqual(["1st XI v Rovers", "3rd XI v Rovers"]);
		expect(card.summary).toBe("Weekend of 12 December 2026");
		expect(card.headline).toBe("Won 2 · Drew 0 · Lost 0");
		expect(weekendRoundUp([game("2026-12-16", "4th XI")])).toBeNull();
	});

	it("shows wins for a team and games for the club", () => {
		const rows = [{ season: "2025/26", gamesPlayed: 20, wins: 12, goalsScored: 50 }];
		expect(teamSeasons(rows, "wins")).toMatchObject({ legend: ["Goals", "Wins"], bars: [{ label: "25/26", value: 50, secondary: 12 }] });
		expect(teamSeasons(rows, "gamesPlayed")).toMatchObject({ legend: ["Goals", "Games"], bars: [{ secondary: 20 }] });
	});

	it("shows a team's current run only when the filters reach today", () => {
		const data = { wins: { current: 2, allTimeBest: 9 }, unbeaten: { current: 0, allTimeBest: 0 } };
		expect(teamStreaks(data, {})).toEqual({ kind: "tiles", tiles: [{ label: "Wins", value: "9", note: "Now: 2" }] });
		expect(teamStreaks(data, { timeRange: { type: "season", seasons: ["2018/19"] } })).toEqual({ kind: "tiles", tiles: [{ label: "Wins", value: "9" }] });
	});

	it("finds the right XI when two share a division", () => {
		const table = [{ team: "Dorkinians 7th" }, { team: "Old Boys" }, { team: "Dorkinians 8th" }, { team: "Dorkinians IV" }, { team: "Dorkinians" }];
		expect(findDorkiniansRow(table, "8s")).toBe(table[2]);
		expect(findDorkiniansRow(table, "4s")).toBe(table[3]);
		expect(findDorkiniansRow(table, "1s")).toBe(table[4]);
		expect(findDorkiniansRow(table, "5s")).toBeUndefined();
	});

	it("words a league finish", () => {
		const row = { position: 2, team: "Dorkinians 3rd", played: 20, won: 12, drawn: 3, lost: 5, goalsFor: 50, goalsAgainst: 30, points: 39 };
		const card = seasonFinish({ season: "2024/25", division: "Division 2", teamKey: "3s", captains: ["A", "B"], table: [row] });
		expect(card).toMatchObject({ headline: "2nd in Division 2", details: "2024/25 · 1 teams · Captains: A & B" });
		if (card?.kind !== "tiles") throw new Error("expected tiles");
		expect(card.tiles).toContainEqual({ label: "Goal difference", value: "+20" });
	});

	it("compares teams by win percentage and pairs by win rate", () => {
		expect(clubTeams([{ team: "1st XI", data: { gamesPlayed: 200, winPercentage: 55.6 } }])).toMatchObject({ unit: "%", bars: [{ label: "1sts", value: 56, note: "200" }] });
		expect(clubPartnerships([{ player1: "A", player2: "B", matches: 6, winRate: 83.3 }])).toMatchObject({ rows: [{ title: "1. A & B", detail: "83.3%", sub: "won in 6 games" }] });
	});

	it("says what each card covers", () => {
		const filters = { ...everything, position: ["GK"], teams: ["1st XI"], timeRange: { type: "season", seasons: ["2025/26"] } };
		expect(filterSummary(filters, "team-form")).toBe("2025/26");
		expect(filterSummary(filters, "team-top-players")).toBe("2025/26 · GK");
		expect(filterSummary(filters, "team-seasons")).toBe("All seasons · GK");
		expect(filterSummary(filters, "team-finish")).toBe("All time");
		expect(filterSummary({}, "match")).toBe("Most fantasy points · All time");
		expect(filterSummary(filters, "club-teams")).toBe("2025/26 · All teams");
		expect(filterSummary(filters, "club-numbers")).toBe("2025/26 · 1st XI · GK");
	});
});
