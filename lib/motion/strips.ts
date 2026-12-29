export const STRIP_HEIGHT = 44;

/** How tall a game's bar is: a rating of 4 or less is a stub, 10 fills the strip. A game with no rating sits low. */
export function barHeight(rating: number | null): number {
	const from = Math.min(10, Math.max(4, rating ?? 4.6));
	return Math.round(8 + ((from - 4) / 6) * (STRIP_HEIGHT - 8 - 9));
}
