import { buildFilterConditions, partitionFilterConditions } from "@/lib/stats/filterConditions";

export type GamesScope = { scope: "player"; playerName: string } | { scope: "team"; teamName: string } | { scope: "club" };

/**
 * How many games a set of filters leaves, counted the way each stats page counts them: a player's own games, or the
 * fixtures of one team or the whole club (where position narrows the players, not the games).
 */
export function gamesCountQuery(scope: GamesScope, filters: Record<string, unknown> | null, graphLabel: string): { query: string; params: Record<string, unknown> } {
	const params: Record<string, unknown> = { graphLabel };
	const asked = scope.scope === "team" ? { ...filters, teams: [scope.teamName] } : filters;
	const conditions = buildFilterConditions(asked, params);
	if (scope.scope === "player") {
		params.playerName = scope.playerName;
		const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
		return {
			query: `
				MATCH (p:Player {graphLabel: $graphLabel, playerName: $playerName})-[:PLAYED_IN]->(md:MatchDetail {graphLabel: $graphLabel})
				MATCH (f:Fixture {graphLabel: $graphLabel})-[:HAS_MATCH_DETAILS]->(md)
				${where}
				RETURN count(DISTINCT f) AS games
			`,
			params,
		};
	}
	const { fixture } = partitionFilterConditions(conditions);
	delete params.positions;
	const where = fixture.length > 0 ? `WHERE ${fixture.join(" AND ")}` : "";
	return { query: `MATCH (f:Fixture {graphLabel: $graphLabel}) ${where} RETURN count(f) AS games`, params };
}
