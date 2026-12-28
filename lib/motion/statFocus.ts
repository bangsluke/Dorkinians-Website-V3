/** Which result a player's graphics should finish on. */

export type OppositionRecord = { name: string; goalsPerApp: number; assistsPerApp: number; appearances: number; goals: number; assists: number };

/**
 * The opposition a player has done best against: most goals and assists a game. A single big afternoon does not
 * count while there is someone they have faced three times, then twice. Ties go to more goals and assists, then more games.
 */
export function bestOpposition<T extends OppositionRecord>(rows: readonly T[]): T | null {
	const needed = [3, 2, 1].find((n) => rows.some((r) => r.appearances >= n && r.goals + r.assists > 0));
	if (!needed) return null;
	const total = (r: T): number => r.goals + r.assists;
	return rows
		.filter((r) => r.appearances >= needed && total(r) > 0)
		.reduce<T | null>((best, r) => {
			if (!best) return r;
			const gap = total(r) / r.appearances - total(best) / best.appearances;
			if (Math.abs(gap) > 1e-9) return gap > 0 ? r : best;
			return (total(r) - total(best) || r.appearances - best.appearances) > 0 ? r : best;
		}, null);
}

/** Goalkeepers and defenders are judged on clean sheets, everyone else on goals. */
export function mainMinuteStat({ gk, def, mid, fwd }: { gk: number; def: number; mid: number; fwd: number }): "clean sheet" | "goal" {
	return gk + def > mid + fwd ? "clean sheet" : "goal";
}

/** The timed stats in order, with the one to finish on moved to the end. Without a time for it, goals, assists or MoMs take its place. */
export function finishOn<T extends { short: string; minutes: number }>(stats: readonly T[], short: string): T[] {
	const known = stats.filter((s) => s.minutes > 0);
	const last = [short, "goal", "assist", "MoM"].map((name) => known.find((s) => s.short === name)).find(Boolean);
	return last ? [...known.filter((s) => s !== last), last] : known;
}

/** Share of penalties scored as a whole percentage, or null when none were taken. */
export function conversion(scored: number, missed: number): number | null {
	return scored + missed > 0 ? Math.round((scored / (scored + missed)) * 100) : null;
}
