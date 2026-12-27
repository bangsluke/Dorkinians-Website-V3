export type StatSort = { by: "stat" | "value"; down: boolean };

/** The number in a cell's text ("1,234 mins", "61.5%"), or null for "N/A" and other words. */
export function cellNumber(text: string): number | null {
	const found = /^\D{0,2}?(-?\d[\d,]*(?:\.\d+)?)/.exec(text.trim());
	return found ? Number(found[1].replace(/,/g, "")) : null;
}

/** Indexes of `cells` in their new order. Cells without a number stay at the bottom either way. */
export function sortOrder(cells: { name: string; value: string }[], { by, down }: StatSort): number[] {
	const way = down ? -1 : 1;
	return cells
		.map((c, i) => ({ i, name: c.name, n: cellNumber(c.value) }))
		.sort((a, b) => {
			if (by === "stat") return way * a.name.localeCompare(b.name, "en-GB") || a.i - b.i;
			if (a.n == null || b.n == null) return Number(a.n == null) - Number(b.n == null) || a.i - b.i;
			return way * (a.n - b.n) || a.i - b.i;
		})
		.map((r) => r.i);
}

/** First tap on a heading: biggest number first, or A to Z. Tapping it again turns it round. */
export function nextSort(now: StatSort | null, by: StatSort["by"]): StatSort {
	return now?.by === by ? { by, down: !now.down } : { by, down: by === "value" };
}
