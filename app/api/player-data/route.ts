import { NextRequest, NextResponse } from "next/server";
import { neo4jService } from "@/lib/neo4j";
import { mapPlayerStreakFieldsFromRecord, mapPlayerGraphInsightFieldsFromRecord, computeLiveImpactInsightFields, buildPlayerStatsQuery, buildPlayerProfileHeadlineQuery } from "@/lib/stats/playerDataQueries";
import { getCorsHeadersWithSecurity } from "@/lib/utils/securityHeaders";

const corsHeaders = getCorsHeadersWithSecurity();

export async function OPTIONS() {
	return new NextResponse(null, { status: 200, headers: corsHeaders });
}
export async function GET(request: NextRequest) {
	try {
		const { searchParams } = new URL(request.url);
		const playerName = searchParams.get("playerName");
		const profileHeadlineMode = searchParams.get("profileHeadline") === "1";

		if (!playerName) {
			return NextResponse.json({ error: "Player name is required" }, { status: 400, headers: corsHeaders });
		}

		// Connect to Neo4j
		const connected = await neo4jService.connect();
		if (!connected) {
			return NextResponse.json({ error: "Database connection failed" }, { status: 500, headers: corsHeaders });
		}

		// Helper function to convert Neo4j Integer/Float to JavaScript number
		const toNumber = (value: any): number => {
			if (value === null || value === undefined) return 0;
			if (typeof value === "number") {
				if (isNaN(value)) return 0;
				return value;
			}
			if (typeof value === "object") {
				if ("toNumber" in value && typeof value.toNumber === "function") {
					return value.toNumber();
				}
				if ("low" in value && "high" in value) {
					const low = value.low || 0;
					const high = value.high || 0;
					return low + high * 4294967296;
				}
				if ("toString" in value) {
					const num = Number(value.toString());
					return isNaN(num) ? 0 : num;
				}
			}
			const num = Number(value);
			return isNaN(num) ? 0 : num;
		};

		if (profileHeadlineMode) {
			const { query, params } = buildPlayerProfileHeadlineQuery(playerName);
			const result = await neo4jService.runQuery(query, params);
			if (result.records.length === 0) {
				return NextResponse.json({ error: "Player not found" }, { status: 404, headers: corsHeaders });
			}
			const record = result.records[0];
			if (record.get("allowOnSite") === false) {
				return NextResponse.json({ error: "Player not found" }, { status: 404, headers: corsHeaders });
			}
			const playerData = {
				playerName: record.get("playerName"),
				appearances: toNumber(record.get("appearances")),
				allGoalsScored: toNumber(record.get("allGoalsScored")),
				assists: toNumber(record.get("assists")),
				minutes: toNumber(record.get("minutes")),
				mom: toNumber(record.get("mom")),
				fantasyPoints: Math.round(toNumber(record.get("fantasyPoints"))),
				averageMatchRating: Math.round(toNumber(record.get("averageMatchRating")) * 10) / 10,
				numberTeamsPlayedFor: toNumber(record.get("numberTeamsPlayedFor")),
			};
			return NextResponse.json({ playerData }, { headers: { ...corsHeaders, "Cache-Control": "public, max-age=120" } });
		}

		// Build query with no filters
		const { query, params } = buildPlayerStatsQuery(playerName, null);

		const result = await neo4jService.runQuery(query, params);

		if (result.records.length === 0) {
			return NextResponse.json({ error: "Player not found" }, { status: 404, headers: corsHeaders });
		}

		// Extract aggregated stats from result
		const record = result.records[0];
		
		const playerData = {
			id: record.get("id"),
			playerName: record.get("playerName"),
			allowOnSite: record.get("allowOnSite"),
			gk: toNumber(record.get("gk")),
			def: toNumber(record.get("def")),
			mid: toNumber(record.get("mid")),
			fwd: toNumber(record.get("fwd")),
			gkMinutes: toNumber(record.get("gkMinutes")),
			defMinutes: toNumber(record.get("defMinutes")),
			midMinutes: toNumber(record.get("midMinutes")),
			fwdMinutes: toNumber(record.get("fwdMinutes")),
			appearances: toNumber(record.get("appearances")),
			minutes: toNumber(record.get("minutes")),
			mom: toNumber(record.get("mom")),
			goals: toNumber(record.get("goals")),
			assists: toNumber(record.get("assists")),
			yellowCards: toNumber(record.get("yellowCards")),
			redCards: toNumber(record.get("redCards")),
			saves: toNumber(record.get("saves")),
			ownGoals: toNumber(record.get("ownGoals")),
			conceded: toNumber(record.get("conceded")),
			cleanSheets: toNumber(record.get("cleanSheets")),
			gkCleanSheets: toNumber(record.get("gkCleanSheets")),
			penaltiesScored: toNumber(record.get("penaltiesScored")),
			penaltiesMissed: toNumber(record.get("penaltiesMissed")),
			penaltiesConceded: toNumber(record.get("penaltiesConceded")),
			penaltiesSaved: toNumber(record.get("penaltiesSaved")),
			penaltyShootoutPenaltiesScored: toNumber(record.get("penaltyShootoutPenaltiesScored")),
			penaltyShootoutPenaltiesMissed: toNumber(record.get("penaltyShootoutPenaltiesMissed")),
			penaltyShootoutPenaltiesSaved: toNumber(record.get("penaltyShootoutPenaltiesSaved")),
			fantasyPoints: Math.round(toNumber(record.get("fantasyPoints"))),
			allGoalsScored: toNumber(record.get("allGoalsScored")),
			openPlayGoalsScored: toNumber(record.get("openPlayGoalsScored")),
			goalInvolvements: toNumber(record.get("goalInvolvements")),
			goalsPerApp: toNumber(record.get("goalsPerApp")),
			concededPerApp: toNumber(record.get("concededPerApp")),
			minutesPerGoal: toNumber(record.get("minutesPerGoal")),
			minutesPerCleanSheet: toNumber(record.get("minutesPerCleanSheet")),
			fantasyPointsPerApp: toNumber(record.get("fantasyPointsPerApp")),
			minutesPerApp: toNumber(record.get("minutesPerApp")),
			assistsPerApp: toNumber(record.get("assistsPerApp")),
			goalInvolvementsPerApp: toNumber(record.get("goalInvolvementsPerApp")),
			penaltyConversionRate: toNumber(record.get("penaltyConversionRate")),
			winRateWhenScoring: toNumber(record.get("winRateWhenScoring")),
			distance: toNumber(record.get("distance")),
			homeGames: toNumber(record.get("homeGames")),
			homeWins: toNumber(record.get("homeWins")),
			homeGamesPercentWon: toNumber(record.get("homeGamesPercentWon")),
			awayGames: toNumber(record.get("awayGames")),
			awayWins: toNumber(record.get("awayWins")),
			awayGamesPercentWon: toNumber(record.get("awayGamesPercentWon")),
			gamesPercentWon: toNumber(record.get("gamesPercentWon")),
			pointsPerGame: toNumber(record.get("pointsPerGame")),
			wins: toNumber(record.get("wins")),
			draws: toNumber(record.get("draws")),
			losses: toNumber(record.get("losses")),
			mostPlayedForTeam: record.get("mostPlayedForTeam") || "",
			mostPlayedForTeamAppearances: toNumber(record.get("mostPlayedForTeamAppearances")),
			numberTeamsPlayedFor: toNumber(record.get("numberTeamsPlayedFor")),
			mostScoredForTeam: record.get("mostScoredForTeam") || "",
			mostScoredForTeamGoals: toNumber(record.get("mostScoredForTeamGoals")),
			numberSeasonsPlayedFor: toNumber(record.get("numberSeasonsPlayedFor")),
			oppositionPlayed: toNumber(record.get("oppositionPlayed")),
			competitionsCompeted: toNumber(record.get("competitionsCompeted")),
			teammatesPlayedWith: toNumber(record.get("teammatesPlayedWith")),
			graphLabel: record.get("graphLabel"),
			starts: toNumber(record.get("starts")),
			subAppearances: toNumber(record.get("subAppearances")),
			winRateWhenStarting: toNumber(record.get("winRateWhenStarting")),
			winRateFromBench: toNumber(record.get("winRateFromBench")),
			startRatePercent: toNumber(record.get("startRatePercent")),
			goalsPer90: (() => {
				const v = record.get("goalsPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			assistsPer90: (() => {
				const v = record.get("assistsPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			goalInvolvementsPer90: (() => {
				const v = record.get("goalInvolvementsPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			ftpPer90: (() => {
				const v = record.get("ftpPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			cleanSheetsPer90: (() => {
				const v = record.get("cleanSheetsPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			concededPer90: (() => {
				const v = record.get("concededPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			savesPer90: (() => {
				const v = record.get("savesPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			cardsPer90: (() => {
				const v = record.get("cardsPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			momPer90: (() => {
				const v = record.get("momPer90");
				if (v === null || v === undefined) return null;
				return Math.round(toNumber(v) * 100) / 100;
			})(),
			averageMatchRating: (() => {
				const v = record.get("averageMatchRating");
				if (v === null || v === undefined) return null;
				const n = typeof v === "number" ? v : toNumber(v);
				return Math.round(n * 10) / 10;
			})(),
			highestMatchRating: (() => {
				const v = record.get("highestMatchRating");
				if (v === null || v === undefined) return null;
				const n = typeof v === "number" ? v : toNumber(v);
				return Math.round(n * 10) / 10;
			})(),
			matchesRated8Plus: toNumber(record.get("matchesRated8Plus")),
			...mapPlayerGraphInsightFieldsFromRecord(record, toNumber),
			...mapPlayerStreakFieldsFromRecord(record, toNumber),
		};

		// Seeded impact fields can be null even when live with/without rates exist (filtered route recomputes).
		// Fill career impact so Player Stats Impact section works on the default (unfiltered) view.
		if (
			playerData.impactDelta == null &&
			typeof playerData.mostPlayedForTeam === "string" &&
			playerData.mostPlayedForTeam.trim() !== ""
		) {
			try {
				const liveImpact = await computeLiveImpactInsightFields(
					playerName,
					null,
					playerData.mostPlayedForTeam,
					toNumber
				);
				Object.assign(playerData, liveImpact);
			} catch (impactError) {
				console.warn("player-data GET: live impact compute failed (non-fatal)", impactError);
			}
		}

		return NextResponse.json({ playerData }, { headers: corsHeaders });
	} catch (error) {
		console.error("Error fetching player data:", error);
		return NextResponse.json({ error: "Failed to fetch player data" }, { status: 500, headers: corsHeaders });
	}
}
