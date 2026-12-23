/** Share card definitions used by both the picker and the image route, so names, sizes and options cannot drift apart. */
export const SHARE_CARDS = [
	{ id: "key-performance", title: "Key performance", description: "Your main numbers" },
	{ id: "seasons", title: "Season by season", description: "Appearances and goals each season" },
	{ id: "form", title: "Recent form", description: "Ratings from your last 10 games" },
	{ id: "awards", title: "Honours", description: "Awards, captaincies and team selections" },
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

export function shareImageUrl(card: ShareCardId, size: ShareSize, playerName: string, filters: unknown): string {
	const params = new URLSearchParams({ player: playerName, size, filters: JSON.stringify(filters) });
	return `/api/share/${card}?${params}`;
}
