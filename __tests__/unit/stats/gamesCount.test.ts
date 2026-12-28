import { gamesCountQuery } from "@/lib/stats/gamesCountQuery";

const filters = { teams: ["1st XI", "2nd XI"], result: ["Win"], position: ["GK"] };

describe("gamesCountQuery", () => {
	it("counts a player's own games, position included", () => {
		const { query, params } = gamesCountQuery({ scope: "player", playerName: "Luke Bangs" }, filters, "g");
		expect(query).toContain("PLAYED_IN");
		expect(query).toContain("md.class IN $positions");
		expect(query).toContain("count(DISTINCT f)");
		expect(params).toMatchObject({ playerName: "Luke Bangs", teams: ["1st XI", "2nd XI"], results: ["W"], positions: ["GK"] });
	});

	it("counts one team's fixtures whatever teams the filters hold, and ignores position", () => {
		const { query, params } = gamesCountQuery({ scope: "team", teamName: "3rd XI" }, filters, "g");
		expect(query).not.toContain("md.");
		expect(params.teams).toEqual(["3rd XI"]);
		expect(params).not.toHaveProperty("positions");
	});

	it("counts every fixture for the club with no filters", () => {
		const { query } = gamesCountQuery({ scope: "club" }, null, "g");
		expect(query).not.toContain("WHERE");
	});
});
