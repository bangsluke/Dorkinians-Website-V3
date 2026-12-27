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
