import { NextRequest, NextResponse } from "next/server";
import { validatePlayerStatsFilters } from "@/lib/api/validatePlayerStatsFilters";
import { statsReadRateLimiter } from "@/lib/middleware/rateLimiter";
import { neo4jService } from "@/lib/neo4j";
import { gamesCountQuery, type GamesScope } from "@/lib/stats/gamesCountQuery";
import { withStatsCache } from "@/lib/utils/statsRouteCache";

const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

function scopeOf(body: Record<string, unknown>): GamesScope | null {
	const named = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" && value.length <= 100 ? value.trim() : null);
	if (body.scope === "club") return { scope: "club" };
	if (body.scope === "player") {
		const playerName = named(body.playerName);
		return playerName ? { scope: "player", playerName } : null;
	}
	if (body.scope === "team") {
		const teamName = named(body.teamName);
		return teamName ? { scope: "team", teamName } : null;
	}
	return null;
}

/** How many games the filters being chosen would leave. Used by the filter panel as each one is tapped. */
async function handlePost(request: NextRequest): Promise<NextResponse> {
	const limited = await statsReadRateLimiter(request);
	if (limited) return limited;

	let body: Record<string, unknown>;
	try {
		const parsed: unknown = await request.json();
		if (!parsed || typeof parsed !== "object") return bad("Invalid request body");
		body = parsed as Record<string, unknown>;
	} catch {
		return bad("Invalid request body");
	}
	const scope = scopeOf(body);
	if (!scope) return bad("A valid scope is required");
	const problem = validatePlayerStatsFilters(body.filters);
	if (problem) return bad(problem);

	try {
		if (!(await neo4jService.connect())) return NextResponse.json({ error: "Database connection failed" }, { status: 500 });
		const { query, params } = gamesCountQuery(scope, (body.filters as Record<string, unknown> | undefined) ?? null, neo4jService.getGraphLabel());
		const result = await neo4jService.runQuery(query, params);
		const games = result.records[0]?.get("games");
		return NextResponse.json({ games: Number(games ?? 0) });
	} catch (error) {
		console.error("Error counting games:", error);
		return NextResponse.json({ error: "Failed to count games" }, { status: 500 });
	}
}

export const POST = withStatsCache("/api/games-count", handlePost);
