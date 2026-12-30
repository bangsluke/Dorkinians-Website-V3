import { NextRequest, NextResponse } from "next/server";
import type { Record as Neo4jRecord } from "neo4j-driver";
import { neo4jService } from "@/lib/neo4j";
import { buildFilterConditions } from "@/lib/stats/filterConditions";
import { groupSeasonGames, type SeasonOfGames } from "@/lib/stats/seasonGames";

const corsHeaders = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
	return NextResponse.json({}, { headers: corsHeaders });
}

/** Every game a player has played (within the page's filters), grouped by season with the newest first. One request for the whole career. */
export async function POST(request: NextRequest) {
	try {
		const { playerName, filters = null } = await request.json();
		if (!playerName || typeof playerName !== "string" || playerName.trim() === "") {
			return NextResponse.json({ error: "Valid player name is required" }, { status: 400, headers: corsHeaders });
		}
		if (!(await neo4jService.connect())) {
			return NextResponse.json({ error: "Database connection failed" }, { status: 500, headers: corsHeaders });
		}

		const params: Record<string, unknown> = { graphLabel: neo4jService.getGraphLabel(), playerName: playerName.trim() };
		const conditions = ["f.season IS NOT NULL", ...buildFilterConditions(filters, params)];
		const result = await neo4jService.runQuery(
			`
			MATCH (p:Player {graphLabel: $graphLabel, playerName: $playerName})
			MATCH (p)-[:PLAYED_IN]->(md:MatchDetail {graphLabel: $graphLabel})
			MATCH (f:Fixture {graphLabel: $graphLabel})-[:HAS_MATCH_DETAILS]->(md)
			WHERE ${conditions.join(" AND ")}
			RETURN f.season AS season, toString(f.date) AS date, f.id AS id, f.opposition AS opposition, f.homeOrAway AS homeOrAway, f.result AS result, f.status AS status,
			       f.dorkiniansGoals AS scored, f.conceded AS conceded, md.matchRating AS rating,
			       coalesce(md.goals, 0) + coalesce(md.penaltiesScored, 0) AS goals
			ORDER BY season DESC, f.date ASC
		`,
			params,
		);
		const seasons: SeasonOfGames[] = groupSeasonGames(result.records.map((record: Neo4jRecord) => record.toObject()));
		return NextResponse.json({ seasons }, { headers: corsHeaders });
	} catch (error) {
		console.error("Error fetching player games by season:", error);
		return NextResponse.json({ error: "Failed to fetch player games" }, { status: 500, headers: corsHeaders });
	}
}
