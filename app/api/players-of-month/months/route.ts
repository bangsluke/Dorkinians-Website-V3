import { NextRequest, NextResponse } from "next/server";
import { neo4jService } from "@/lib/neo4j";
import { Record } from "neo4j-driver";
import { buildOrderedPomMonths } from "@/lib/utils/playersOfMonthMonths";

const corsHeaders = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
	return new NextResponse(null, { status: 200, headers: corsHeaders });
}

export async function GET(request: NextRequest) {
	try {
		const { searchParams } = new URL(request.url);
		const season = searchParams.get("season");

		if (!season) {
			return NextResponse.json({ error: "Season parameter is required" }, { status: 400, headers: corsHeaders });
		}

		const connected = await neo4jService.connect();
		if (!connected) {
			return NextResponse.json({ error: "Database connection failed" }, { status: 500, headers: corsHeaders });
		}

		const graphLabel = neo4jService.getGraphLabel();

		// Primary source: months with MatchDetail FTP data, plus earliest date for chronological order.
		const matchMonthsQuery = `
			MATCH (md:MatchDetail {graphLabel: $graphLabel, season: $season})
			WHERE md.seasonMonth IS NOT NULL AND md.seasonMonth <> ''
			RETURN md.seasonMonth as seasonMonth, min(md.date) as earliestDate
		`;

		// Secondary source: published PlayersOfTheMonth award rows (covers award-only months).
		const awardDatesQuery = `
			MATCH (pm:PlayersOfTheMonth {graphLabel: $graphLabel, season: $season})
			WHERE pm.date IS NOT NULL
			RETURN DISTINCT pm.date as date
		`;

		const [matchMonthsResult, awardDatesResult] = await Promise.all([
			neo4jService.runQuery(matchMonthsQuery, { graphLabel, season }),
			neo4jService.runQuery(awardDatesQuery, { graphLabel, season }),
		]);

		const seasonMonths: Array<string | null> = [];
		const seasonMonthEarliestDates: unknown[] = [];

		matchMonthsResult.records.forEach((record: Record) => {
			const value = record.get("seasonMonth");
			seasonMonths.push(value == null ? null : String(value));
			seasonMonthEarliestDates.push(record.get("earliestDate"));
		});

		const awardDates = awardDatesResult.records.map((record: Record) => record.get("date"));

		const months = buildOrderedPomMonths({
			season,
			seasonMonths,
			seasonMonthEarliestDates,
			awardDates,
		});

		return NextResponse.json({ months }, { headers: corsHeaders });
	} catch (error) {
		console.error("Error fetching months:", error);
		return NextResponse.json({ error: "Failed to fetch months" }, { status: 500, headers: corsHeaders });
	}
}
