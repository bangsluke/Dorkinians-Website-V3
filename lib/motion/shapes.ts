/** Pure drawing helpers. */
export const RING_OUTER = 92;
export const RING_INNER = 58;
export const RING_MID = (RING_OUTER + RING_INNER) / 2;

function point(r: number, turn: number): string {
	const a = turn * Math.PI * 2 - Math.PI / 2;
	return `${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`;
}

/** A slice of the ring between two fractions of a turn. A full circle stops a hair short, as an arc cannot close on itself. */
export function slicePath(from: number, to: number): string {
	const end = Math.min(to, from + 0.99999);
	const big = end - from > 0.5 ? 1 : 0;
	return `M${point(RING_OUTER, from)}A${RING_OUTER} ${RING_OUTER} 0 ${big} 1 ${point(RING_OUTER, end)}L${point(RING_INNER, end)}A${RING_INNER} ${RING_INNER} 0 ${big} 0 ${point(RING_INNER, from)}Z`;
}

/** First and last initials, e.g. "LB". */
export function initialsOf(name: string | undefined): string {
	const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
	return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
