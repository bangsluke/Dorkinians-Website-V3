import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextRequest, NextResponse } from "next/server";
import { GET as getAwardHistory } from "@/app/api/awards/player-history/route";
import { GET as getCaptainHistory } from "@/app/api/captains/player-history/route";
import { GET as getAwards } from "@/app/api/player-awards/route";
import { GET as getBadges } from "@/app/api/player-badges/route";
import { POST as postPlayerData } from "@/app/api/player-data-filtered/route";
import { POST as postForm } from "@/app/api/player-form/route";
import { POST as postSeasons } from "@/app/api/player-seasonal-stats/route";
import { POST as postStreaks } from "@/app/api/player-streaks/route";
import { POST as postTeams } from "@/app/api/player-team-stats/route";
import { statsReadRateLimiter } from "@/lib/middleware/rateLimiter";
import { awards, badges, comparison, filterSummary, form, keyPerformance, match, opponents, partnerships, seasons, streaks, teams, type CardContent } from "@/lib/share/cardData";
import { loadMatch, loadOpponentRecords } from "@/lib/share/cardQueries";
import { isShareCardId, isShareSize, SHARE_CARDS, SHARE_SIZES, type ShareCardId, type ShareChoice } from "@/lib/share/cards";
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

/** Numbers come from the handlers the Stats page calls, so a card cannot disagree with the page. */
async function loadContent(card: ShareCardId, request: NextRequest, playerName: string, filters: Raw, choice: ShareChoice): Promise<CardContent | null> {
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
	const post = async (handler: (request: NextRequest) => Promise<Response>, route: string, name = playerName) =>
		read(await handler(new NextRequest(new URL(route, request.url), { method: "POST", headers, body: JSON.stringify({ playerName: name, filters }) })));
	const get = async (handler: (request: NextRequest) => Promise<Response>, route: string) =>
		read(await handler(new NextRequest(new URL(`${route}?playerName=${encodeURIComponent(playerName)}`, request.url), { headers })));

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
			return match(await loadMatch(playerName, choice.fixture!));
	}
}

export async function GET(request: NextRequest, context: { params: Promise<{ card: string }> }) {
	const limited = await statsReadRateLimiter(request);
	if (limited) return limited;

	const { card } = await context.params;
	const { searchParams } = request.nextUrl;
	const playerName = searchParams.get("player")?.trim() ?? "";
	const size = searchParams.get("size") ?? "portrait";
	const filtersText = searchParams.get("filters") ?? "{}";
	if (!isShareCardId(card) || !isShareSize(size)) return fail(404, "Unknown card or size");
	if (!playerName || playerName.length > 100 || filtersText.length > 3000) return fail(400, "Invalid player or filters");

	const choice: ShareChoice = { with: searchParams.get("with")?.trim(), fixture: searchParams.get("fixture")?.trim() };
	if (card === "comparison" && (!choice.with || choice.with.length > 100 || choice.with === playerName)) return fail(400, "Choose a second player");
	if (card === "match" && (!choice.fixture || choice.fixture.length > 200)) return fail(400, "Choose a game");

	let filters: Raw;
	try {
		filters = JSON.parse(filtersText) as Raw;
	} catch {
		return fail(400, "Invalid player or filters");
	}
	if (!filters || typeof filters !== "object" || Array.isArray(filters)) return fail(400, "Invalid player or filters");

	try {
		const content = await loadContent(card, request, playerName, filters, choice);
		if (!content) return fail(422, "Not enough games for this card");
		const { width, height } = SHARE_SIZES[size];
		const title = SHARE_CARDS.find((entry) => entry.id === card)!.title;
		return new ImageResponse(
			<ShareCardImage playerName={playerName} title={title} summary={(content.kind === "tiles" && content.summary) || filterSummary(filters, card)} content={content} width={width} height={height} crest={await loadCrest()} />,
			{ width, height, headers: { "Cache-Control": "public, max-age=300" } },
		);
	} catch (error) {
		if (error instanceof UpstreamError && error.status < 500) return fail(error.status, "Could not load this player's stats");
		logError("Share card failed", error);
		return fail(500, "Could not draw the card");
	}
}
