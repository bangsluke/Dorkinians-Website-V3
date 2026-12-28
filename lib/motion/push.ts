/** The most ground either player can win, so the other one's number always has room to be read. */
const MOST = 0.86;

/**
 * How much of the bar the first player ends up holding, from 0 to 1. Whoever is better on the stat takes more of it,
 * so when lower is better (cards, say) the shares swap over.
 */
export function pushShare(first: number, second: number, higherIsBetter: boolean): number {
	if (first === second || !Number.isFinite(first) || !Number.isFinite(second)) return 0.5;
	const lift = Math.max(0, -Math.min(first, second));
	const a = first + lift;
	const b = second + lift;
	const share = (higherIsBetter ? a : b) / (a + b);
	return Math.min(MOST, Math.max(1 - MOST, share));
}

/** Where the line goes on its way to `share`: towards the loser's side first, then too far, then back. */
export function shoves(share: number): number[] {
	const way = share >= 0.5 ? 1 : -1;
	const past = Math.min(0.94, Math.max(0.06, share + way * 0.07));
	return [0.5, 0.5 - way * 0.13, past, share];
}
