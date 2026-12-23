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
	{ id: "match", title: "Single match", description: "Your numbers from one game" },
] as const;

export type ShareCardId = (typeof SHARE_CARDS)[number]["id"];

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

/** `with` is the second player of a comparison, `fixture` the game of a single match card. */
export type ShareChoice = { with?: string; fixture?: string };

export function shareImageUrl(card: ShareCardId, size: ShareSize, playerName: string, filters: unknown, choice: ShareChoice = {}): string {
	const params = new URLSearchParams({ player: playerName, size, filters: JSON.stringify(filters), ...choice });
	return `/api/share/${card}?${params}`;
}
