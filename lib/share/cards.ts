import type { PlayerFilters } from "@/lib/stores/navigation";

/** Every game, for places without filters of their own such as the Profile page. */
export const ALL_GAMES_FILTERS: PlayerFilters = {
	timeRange: { type: "allTime", seasons: [], beforeDate: "", afterDate: "", startDate: "", endDate: "" },
	teams: [],
	location: ["Home", "Away"],
	opposition: { mode: "all", searchTerm: "" },
	competition: { mode: "types", types: ["League", "Cup", "Friendly"], searchTerm: "" },
	result: ["Win", "Draw", "Loss"],
	position: ["GK", "DEF", "MID", "FWD"],
};

/** Share card definitions used by both the picker and the image route, so names, sizes and options cannot drift apart. */
export const SHARE_CARDS = [
	{ id: "key-performance", title: "Key performance", description: "Your main numbers" },
	{ id: "seasons", title: "Season by season", description: "Appearances and goals each season" },
	{ id: "form", title: "Recent form", description: "Ratings from your last 10 games" },
	{ id: "awards", title: "Honours", description: "Awards, captaincies and team selections" },
	{ id: "badges", title: "Badges", description: "Achievement badges, best first" },
	{ id: "partnerships", title: "Best partnerships", description: "The teammates you win most with" },
	{ id: "comparison", title: "Player comparison", description: "Two players side by side" },
	{ id: "streaks", title: "Best streaks", description: "Your longest runs" },
	{ id: "opponents", title: "Favourite opponents", description: "Your record against the teams you've played most" },
	{ id: "teams", title: "Team by team", description: "Appearances and goals for each XI" },
	{ id: "match", title: "Match stats", description: "Your top fantasy points game, or any you choose" },
	{ id: "team-summary", title: "Season summary", description: "Results and goals for the games in your filters" },
	{ id: "team-top-players", title: "Top 5 players", description: "The team's leaders for the stat you choose" },
	{ id: "team-form", title: "Recent form", description: "The last 10 results with scores" },
	{ id: "team-seasons", title: "Season by season", description: "Goals and wins each season" },
	{ id: "team-streaks", title: "Streaks", description: "The team's current and best runs" },
	{ id: "team-finish", title: "Best season finish", description: "The team's highest league position" },
	{ id: "club-numbers", title: "Club in numbers", description: "Games, goals and players used across the club" },
	{ id: "club-top-players", title: "Top 5 players", description: "The whole club's leaders for the stat you choose" },
	{ id: "club-teams", title: "Team v team", description: "Every XI's win percentage side by side" },
	{ id: "club-partnerships", title: "Top partnerships", description: "The pairs who win most together" },
	{ id: "club-seasons", title: "Season by season", description: "Goals and games each season" },
	{ id: "club-round-up", title: "Weekend round-up", description: "Every result from the latest weekend" },
] as const;

export type ShareCardId = (typeof SHARE_CARDS)[number]["id"];

/** Whose stats a card shows */
export type ShareKind = "player" | "team" | "club";

export function cardKind(card: ShareCardId): ShareKind {
	return card.startsWith("team-") ? "team" : card.startsWith("club-") ? "club" : "player";
}

/** The dialog's list. A comparison needs two names, so it is shared from the Player Comparison page instead. */
export function cardsFor(kind: ShareKind) {
	return SHARE_CARDS.filter((card) => cardKind(card.id) === kind && card.id !== "comparison");
}

/** What the top 5 can be ranked by, with the names the Stats pages use. */
export const TOP_STATS = {
	fantasyPoints: "Fantasy points",
	goals: "Goals",
	assists: "Assists",
	goalInvolvements: "Goal involvements",
	appearances: "Appearances",
	mom: "Man of the match",
	cleanSheets: "Clean sheets",
	saves: "Saves",
	minutes: "Minutes",
} as const;

export type TopStat = keyof typeof TOP_STATS;

export function isTopStat(value: string): value is TopStat {
	return Object.keys(TOP_STATS).includes(value);
}

/** Cards that show the same numbers whatever the filters. */
export const ignoresFilters = (card: ShareCardId): boolean => ["awards", "badges", "team-finish", "club-round-up"].includes(card);

export const isTopPlayersCard = (card: ShareCardId): boolean => card === "team-top-players" || card === "club-top-players";

export const SHARE_SIZES = {
	portrait: { width: 1080, height: 1350, label: "Post" },
	story: { width: 1080, height: 1920, label: "Story" },
	landscape: { width: 1200, height: 630, label: "Wide" },
} as const;

export type ShareSize = keyof typeof SHARE_SIZES;

export function isShareCardId(value: string): value is ShareCardId {
	return SHARE_CARDS.some((card) => card.id === value);
}

export function isShareSize(value: string): value is ShareSize {
	return Object.keys(SHARE_SIZES).includes(value);
}

/**
 * `with` is the second player of a comparison. `fixture` picks a game for the match card, which otherwise shows the best one.
 * `stat` ranks a top 5.
 */
export type ShareChoice = { with?: string; fixture?: string; stat?: TopStat };

/** `name` is a player or a team, and unused for the club. */
export function shareImageUrl(card: ShareCardId, size: ShareSize, name: string, filters: unknown, choice: ShareChoice = {}): string {
	const kind = cardKind(card);
	const params = new URLSearchParams({ ...(kind !== "club" && { [kind]: name }), size, filters: JSON.stringify(filters), ...choice });
	return `/api/share/${card}?${params}`;
}
