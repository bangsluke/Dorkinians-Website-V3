const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** `count` months ending on `month`, going back through the season one page at a time (latest first). */
export function monthsUpTo(month: string, count: number): string[] {
	const end = MONTHS.findIndex((m) => m.slice(0, 3).toLowerCase() === month.trim().slice(0, 3).toLowerCase());
	if (end < 0) return [month];
	return Array.from({ length: count }, (_, i) => MONTHS[(end + count - 1 - i) % 12]);
}

/** What starting is worth, in whole points so it matches the two rates shown above it. */
export function startVerdict(starts: number, subs: number, winStart: number, winBench: number): { headline: string | null; text: string } {
	if (starts === 0) return { headline: null, text: "Every game so far from the bench" };
	if (subs === 0) return { headline: null, text: "Started every game" };
	const gap = Math.round(winStart) - Math.round(winBench);
	if (gap === 0) return { headline: "Level", text: "wins just as often from the bench" };
	return { headline: `${gap > 0 ? "+" : "-"}${Math.abs(gap)}%`, text: gap > 0 ? "more wins when starting" : "fewer wins when starting" };
}

/** What spins past before Wrapped opens: ten years (or seasons) back, ending on this one. */
export function wheelYears(label: string, count = 11): string[] {
	const found = /^(\d{4})(\/\d{2,4})?$/.exec(label.trim());
	if (!found) return [label];
	const last = Number(found[1]);
	const long = (found[2]?.length ?? 0) > 3;
	return Array.from({ length: count }, (_, i) => {
		const y = last - count + 1 + i;
		if (!found[2]) return String(y);
		return `${y}/${long ? y + 1 : String((y + 1) % 100).padStart(2, "0")}`;
	});
}

/** What a week's points came from, added up over its games, in the order they were given and without the zeros. `count` is how many it took, such as goals. */
export function weekParts(games: readonly { stat: string; points: number; value?: number | string }[][]): { label: string; points: number; count: number }[] {
	const sums = new Map<string, { points: number; count: number }>();
	for (const line of games.flat()) {
		const was = sums.get(line.stat) ?? { points: 0, count: 0 };
		sums.set(line.stat, { points: was.points + line.points, count: was.count + (Number(line.value) || 0) });
	}
	const parts = [...sums].map(([label, { points, count }]) => ({ label, points: Math.round(points), count: Math.round(count) })).filter((p) => p.points !== 0);
	return [...parts.filter((p) => p.points > 0), ...parts.filter((p) => p.points < 0)];
}
