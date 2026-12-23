import { neo4jService } from "@/lib/neo4j";
import { buildFilterConditions } from "@/lib/stats/filterConditions";

type Raw = Record<string, unknown>;

const PLAYER_GAMES = `
	MATCH (p:Player {graphLabel: $graphLabel, playerName: $playerName})-[:PLAYED_IN]->(md:MatchDetail {graphLabel: $graphLabel})
	MATCH (f:Fixture {graphLabel: $graphLabel})-[:HAS_MATCH_DETAILS]->(md)`;

async function run(query: string, params: Raw): Promise<Raw[]> {
	if (!(await neo4jService.connect())) throw new Error("Database connection failed");
	const result = await neo4jService.runQuery(query, params);
	return result.records.map((record: { toObject: () => Raw }) =>
		Object.fromEntries(Object.entries(record.toObject()).map(([key, value]) => [key, typeof value === "object" && value !== null ? Number(String(value)) : value])),
	);
}

/** Record against every opponent. The Stats page's own list leaves out opponents the player never scored or assisted against. */
export function loadOpponentRecords(playerName: string, filters: Raw): Promise<Raw[]> {
	const params: Raw = { graphLabel: neo4jService.getGraphLabel(), playerName };
	const conditions = ["trim(coalesce(f.opposition, '')) <> ''", ...buildFilterConditions(filters, params)];
	return run(
		`${PLAYER_GAMES}
		WHERE ${conditions.join(" AND ")}
		RETURN f.opposition AS opposition, count(md) AS games,
			sum(CASE WHEN f.result = 'W' THEN 1 ELSE 0 END) AS wins,
			sum(CASE WHEN f.result = 'D' THEN 1 ELSE 0 END) AS draws,
			sum(CASE WHEN f.result = 'L' THEN 1 ELSE 0 END) AS losses`,
		params,
	);
}

/** The chosen game, only if this player played in it, or without one their highest scoring game within the filters. */
export async function loadMatch(playerName: string, filters: Raw, fixtureId?: string): Promise<Raw | null> {
	const params: Raw = { graphLabel: neo4jService.getGraphLabel(), playerName };
	const conditions = fixtureId ? ["f.id = $fixtureId"] : ["md.fantasyPoints IS NOT NULL", ...buildFilterConditions(filters, params)];
	if (fixtureId) params.fixtureId = fixtureId;
	const rows = await run(
		`${PLAYER_GAMES}
		WHERE ${conditions.join(" AND ")}
		RETURN toString(f.date) AS date, f.opposition AS opposition, f.homeOrAway AS homeOrAway, f.result AS result, f.compType AS compType,
			md.team AS team, f.dorkiniansGoals AS goalsFor, f.conceded AS goalsAgainst, md.class AS position, toFloat(md.matchRating) AS matchRating,
			toFloat(md.fantasyPoints) AS fantasyPoints, md.minutes AS minutes, md.goals AS goals, md.penaltiesScored AS penaltiesScored,
			md.assists AS assists, md.mom AS mom, md.cleanSheets AS cleanSheets, md.saves AS saves
		ORDER BY fantasyPoints DESC, coalesce(matchRating, 0) DESC, date DESC
		LIMIT 1`,
		params,
	);
	return rows[0] ?? null;
}

/** Every result of the current season, in team order. */
export function loadSeasonResults(): Promise<Raw[]> {
	return run(
		`MATCH (played:Fixture {graphLabel: $graphLabel})
		WHERE played.result IN ['W', 'D', 'L']
		WITH max(played.season) AS season
		MATCH (f:Fixture {graphLabel: $graphLabel, season: season})
		WHERE f.result IN ['W', 'D', 'L']
		RETURN f.team AS team, toString(f.date) AS date, f.opposition AS opposition, f.homeOrAway AS homeOrAway, f.result AS result, f.compType AS compType,
			f.dorkiniansGoals AS goalsScored, f.conceded AS goalsConceded
		ORDER BY team, date`,
		{ graphLabel: neo4jService.getGraphLabel() },
	);
}
