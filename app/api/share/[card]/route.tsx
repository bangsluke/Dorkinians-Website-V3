import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextRequest, NextResponse } from "next/server";
import { GET as getAwardHistory } from "@/app/api/awards/player-history/route";
import { GET as getCaptainHistory } from "@/app/api/captains/player-history/route";
import { GET as getAwards } from "@/app/api/player-awards/route";
import { GET as getBadges } from "@/app/api/player-badges/route";
import { POST as postClubPartnerships } from "@/app/api/club-top-partnerships/route";
import { POST as postPlayerData } from "@/app/api/player-data-filtered/route";
import { POST as postForm } from "@/app/api/player-form/route";
import { POST as postSeasons } from "@/app/api/player-seasonal-stats/route";
import { POST as postStreaks } from "@/app/api/player-streaks/route";
import { POST as postTeams } from "@/app/api/player-team-stats/route";
import { POST as postSeasonFinish } from "@/app/api/team-best-season-finish/route";
import { POST as postTeamData } from "@/app/api/team-data-filtered/route";
import { POST as postTeamFixtures } from "@/app/api/team-recent-fixtures/route";
import { POST as postTeamSeasons } from "@/app/api/team-seasonal-stats/route";
import { POST as postTopPlayers } from "@/app/api/top-players-stats/route";
import { statsReadRateLimiter } from "@/lib/middleware/rateLimiter";
import {
	awards,
	badges,
	clubNumbers,
	clubPartnerships,
	clubTeams,
	comparison,
	filterSummary,
	form,
	keyPerformance,
	match,
	opponents,
	partnerships,
	results,
	seasonFinish,
	seasons,
	streaks,
	teams,
	teamSeasons,
	teamStreaks,
	teamSummary,
	topPlayers,
	type CardContent,
} from "@/lib/share/cardData";
import { loadLatestResults, loadMatch, loadOpponentRecords } from "@/lib/share/cardQueries";
import { cardKind, isShareCardId, isShareSize, isTopPlayersCard, isTopStat, SHARE_CARDS, SHARE_SIZES, TOP_STATS, type ShareCardId, type ShareChoice } from "@/lib/share/cards";
import { ShareCardImage } from "@/lib/share/ShareCardImage";
import { logError } from "@/lib/utils/logger";

export const runtime = "nodejs";

type Raw = Record<string, unknown>;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

let crest: Promise<string | null> | undefined;
function loadCrest(): Promise<string | null> {
	crest ??= readFile(path.join(process.cwd(), "public", "icons", "icon-192x192.png"))
		.then((file) => `data:image/png;base64,${file.toString("base64")}`)
		.catch(() => null);
	return crest;
}

class UpstreamError extends Error {
	constructor(readonly status: number) {
		super(`Stats route answered ${status}`);
	}
}

type Handler = (request: NextRequest) => Promise<Response>;

/** Numbers come from the handlers the Stats pages call, so a card cannot disagree with the page. */
function statsCaller(request: NextRequest) {
	const headers = new Headers({
		"Content-Type": "application/json",
		// These are in-process calls, so satisfy the handlers' CSRF check with a matching pair
		"X-CSRF-Token": "share",
		cookie: "csrf-token=share",
	});
	for (const name of ["x-nf-client-connection-ip", "x-forwarded-for"]) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	const read = async (response: Response): Promise<Raw> => {
		if (!response.ok) throw new UpstreamError(response.status);
		return (await response.json()) as Raw;
	};
	return {
		post: async (handler: Handler, route: string, body: Raw) => read(await handler(new NextRequest(new URL(route, request.url), { method: "POST", headers, body: JSON.stringify(body) }))),
		get: async (handler: Handler, route: string) => read(await handler(new NextRequest(new URL(route, request.url), { headers }))),
	};
}

async function loadPlayerContent(card: ShareCardId, request: NextRequest, playerName: string, filters: Raw, choice: ShareChoice): Promise<CardContent | null> {
	const caller = statsCaller(request);
	const post = (handler: Handler, route: string, name = playerName) => caller.post(handler, route, { playerName: name, filters });
	const get = (handler: Handler, route: string) => caller.get(handler, `${route}?playerName=${encodeURIComponent(playerName)}`);

	const loadPlayer = async (name: string): Promise<Raw> => {
		const player = (await post(postPlayerData, "/api/player-data-filtered", name)).playerData as Raw | undefined;
		if (!player || player.allowOnSite === false) throw new UpstreamError(404);
		return player;
	};
	const player = await loadPlayer(playerName);

	switch (card) {
		case "key-performance":
			return keyPerformance(player);
		case "seasons":
			return seasons(((await post(postSeasons, "/api/player-seasonal-stats")).seasonalStats as Raw[]) ?? []);
		case "form":
			return form(((await post(postForm, "/api/player-form")).recentFormMatches as Raw[]) ?? []);
		case "awards": {
			const [counts, history, captaincies] = await Promise.all([
				get(getAwards, "/api/player-awards"),
				get(getAwardHistory, "/api/awards/player-history"),
				get(getCaptainHistory, "/api/captains/player-history"),
			]);
			return awards(counts, (history.awards as Raw[]) ?? [], (captaincies.captaincies as Raw[]) ?? []);
		}
		case "badges":
			return badges(await get(getBadges, "/api/player-badges"));
		case "partnerships":
			return partnerships(player);
		case "comparison":
			return comparison([playerName, choice.with!], player, await loadPlayer(choice.with!));
		case "streaks":
			return streaks(((await post(postStreaks, "/api/player-streaks")).streaks as Raw) ?? {}, filters);
		case "opponents":
			return opponents(await loadOpponentRecords(playerName, filters));
		case "teams":
			return teams(((await post(postTeams, "/api/player-team-stats")).teamStats as Raw[]) ?? []);
		case "match":
			return match(await loadMatch(playerName, filters, choice.fixture));
		default:
			return null;
	}
}

const XIS = ["1st XI", "2nd XI", "3rd XI", "4th XI", "5th XI", "6th XI", "7th XI", "8th XI"];

/** Without a team the card covers the whole club, within any teams chosen in the filters. */
async function loadTeamContent(card: ShareCardId, request: NextRequest, team: string | null, filters: Raw, choice: ShareChoice): Promise<CardContent | null> {
	const { post } = statsCaller(request);
	const teamName = team ?? "Whole Club";
	const scoped = team ? { ...filters, teams: [team] } : filters;
	const loadTeam = async () => (await post(postTeamData, "/api/team-data-filtered", { teamName, filters: scoped })).teamData as Raw;

	try {
		switch (card) {
			case "team-summary":
				return teamSummary(await loadTeam());
			case "club-numbers":
				return clubNumbers(await loadTeam());
			case "team-streaks":
				return teamStreaks((await loadTeam()).teamStreaks as Raw | undefined, filters);
			case "team-top-players":
			case "club-top-players": {
				const statType = choice.stat ?? "fantasyPoints";
				return topPlayers(((await post(postTopPlayers, "/api/top-players-stats", { filters: scoped, statType })).players as Raw[]) ?? [], statType);
			}
			case "team-form":
				return results(((await post(postTeamFixtures, "/api/team-recent-fixtures", { teamName, filters: scoped })).fixtures as Raw[]) ?? []);
			case "team-seasons":
			case "club-seasons":
				return teamSeasons(((await post(postTeamSeasons, "/api/team-seasonal-stats", { teamName, filters: scoped })).seasonalStats as Raw[]) ?? [], team ? "wins" : "gamesPlayed");
			case "team-finish":
				return seasonFinish(await post(postSeasonFinish, "/api/team-best-season-finish", { teamName }));
			case "club-teams":
				return clubTeams(((await post(postTeamData, "/api/team-data-filtered", { teamNames: XIS, filters: { ...filters, teams: [] } })).teams as Raw[]) ?? []);
			case "club-partnerships":
				return clubPartnerships(((await post(postClubPartnerships, "/api/club-top-partnerships", { filters, sortMode: "bestWinRate" })).partnerships as Raw[]) ?? []);
			case "club-round-up":
				return results(await loadLatestResults());
			default:
				return null;
		}
	} catch (error) {
		// These routes answer 404 when no games match
		if (error instanceof UpstreamError && error.status === 404) return null;
		throw error;
	}
}

function cardTitle(card: ShareCardId, filters: Raw, choice: ShareChoice): string {
	const timeRange = filters.timeRange as { type?: string; seasons?: string[] } | undefined;
	// A game someone picked isn't necessarily their best
	if (card === "match" && choice.fixture) return "Match stats";
	if (isTopPlayersCard(card)) return `Top 5: ${TOP_STATS[choice.stat ?? "fantasyPoints"]}`;
	if (card === "team-summary" && !(timeRange?.type === "season" && timeRange.seasons?.length === 1)) return "Team summary";
	return SHARE_CARDS.find((entry) => entry.id === card)!.title;
}

export async function GET(request: NextRequest, context: { params: Promise<{ card: string }> }) {
	const limited = await statsReadRateLimiter(request);
	if (limited) return limited;

	const { card } = await context.params;
	const { searchParams } = request.nextUrl;
	const size = searchParams.get("size") ?? "portrait";
	const filtersText = searchParams.get("filters") ?? "{}";
	if (!isShareCardId(card) || !isShareSize(size)) return fail(404, "Unknown card or size");
	const kind = cardKind(card);
	const name = kind === "club" ? "Dorkinians FC" : (searchParams.get(kind)?.trim() ?? "");
	if (!name || name.length > 100 || filtersText.length > 3000) return fail(400, `Invalid ${kind} or filters`);

	const stat = searchParams.get("stat") || undefined;
	if (stat && !isTopStat(stat)) return fail(400, "Unknown stat");
	const choice: ShareChoice = { stat: stat as ShareChoice["stat"], with: searchParams.get("with")?.trim(), fixture: searchParams.get("fixture")?.trim() || undefined };
	if (card === "comparison" && (!choice.with || choice.with.length > 100 || choice.with === name)) return fail(400, "Choose a second player");
	if (choice.fixture && choice.fixture.length > 200) return fail(400, "Unknown game");

	let filters: Raw;
	try {
		filters = JSON.parse(filtersText) as Raw;
	} catch {
		return fail(400, `Invalid ${kind} or filters`);
	}
	if (!filters || typeof filters !== "object" || Array.isArray(filters)) return fail(400, `Invalid ${kind} or filters`);

	try {
		const content = await (kind === "player" ? loadPlayerContent(card, request, name, filters, choice) : loadTeamContent(card, request, kind === "team" ? name : null, filters, choice));
		if (!content) return fail(422, "Not enough games for this card");
		const { width, height } = SHARE_SIZES[size];
		// No filters apply to a game someone picked
		const summary = card === "match" && choice.fixture ? "" : filterSummary(filters, card);
		return new ImageResponse(
			<ShareCardImage name={kind === "team" ? `Dorkinians ${name}` : name} title={cardTitle(card, filters, choice)} summary={summary} content={content} width={width} height={height} crest={await loadCrest()} />,
			{ width, height, headers: { "Cache-Control": "public, max-age=300" } },
		);
	} catch (error) {
		if (error instanceof UpstreamError && error.status < 500) return fail(error.status, "Could not load these stats");
		logError("Share card failed", error);
		return fail(500, "Could not draw the card");
	}
}
