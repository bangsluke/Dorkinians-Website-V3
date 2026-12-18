export type WrappedStreakAppearance = {
	goals: number;
	assists: number;
	cleanSheets: number;
	yellowCards: number;
	redCards: number;
	result: string;
};

function longestRun(rows: WrappedStreakAppearance[], pred: (row: WrappedStreakAppearance) => boolean): number {
	let best = 0;
	let current = 0;
	for (const row of rows) {
		if (pred(row)) {
			current += 1;
			if (current > best) best = current;
		} else {
			current = 0;
		}
	}
	return best;
}

function isWinResult(raw: string): boolean {
	const u = raw.trim().toUpperCase();
	return u === "W" || u.startsWith("WIN");
}

/**
 * Longest consecutive-appearance streaks in date order (player games only).
 * Appearance streak is omitted: without missed team fixtures it equals total apps.
 */
export function pickLongestAppearanceWindowStreak(
	rows: WrappedStreakAppearance[],
): { type: string; value: number } | null {
	const candidates: [string, number][] = [
		["Scoring", longestRun(rows, (r) => r.goals > 0)],
		["Assist", longestRun(rows, (r) => r.assists > 0)],
		["Clean sheet", longestRun(rows, (r) => r.cleanSheets > 0)],
		["Discipline (no cards)", longestRun(rows, (r) => r.yellowCards <= 0 && r.redCards <= 0)],
		["Win", longestRun(rows, (r) => isWinResult(r.result))],
	];
	let best: { type: string; value: number } | null = null;
	for (const [type, value] of candidates) {
		if (value >= 3 && (!best || value > best.value)) {
			best = { type, value };
		}
	}
	return best;
}
