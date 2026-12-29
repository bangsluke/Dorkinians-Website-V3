import { statIconSrc } from "@/lib/motion/statIcons";

export type Peek = { label: string; icon: string; total: number; seasons: { season: string; value: number }[] };
type Want = { key: string; label: string; icon: string; total: number; of: (row: Record<string, unknown>) => number };

/**
 * Season charts for headline boxes, keyed by box. A box only opens when its seasons add up to the number on it, so
 * the chart can never disagree with the box, and only when there are at least two seasons to compare.
 */
export function seasonPeeks(rows: Record<string, unknown>[], wants: Want[]): Record<string, Peek> {
	if (rows.length < 2) return {};
	const out: Record<string, Peek> = {};
	for (const w of wants) {
		const seasons = rows.map((r) => ({ season: String(r.season ?? ""), value: w.of(r) }));
		const sum = seasons.reduce((n, s) => n + s.value, 0);
		if (w.total > 0 && Math.round(sum) === Math.round(w.total)) out[w.key] = { label: w.label, icon: w.icon, total: w.total, seasons };
	}
	return out;
}

/** "2021/22" or "2021-22" as "21/22", to fit under a bar. */
export function shortSeason(season: string): string {
	const m = /^(?:20)?(\d\d)\D+(?:20)?(\d\d)$/.exec(season.trim());
	return m ? `${m[1]}/${m[2]}` : season;
}

/** The line at the top: the best season, or that several share it. */
export function peekNote(seasons: Peek["seasons"]): string {
	const most = Math.max(...seasons.map((s) => s.value));
	const best = seasons.filter((s) => s.value === most);
	return best.length === 1 ? `Best: ${most.toLocaleString()} in ${shortSeason(best[0].season)}` : `Best: ${most.toLocaleString()}, in ${best.length} seasons`;
}

const num = (v: unknown): number => Number(v) || 0;

/** The headline boxes of Team Stats and Club Stats that can be split by season. */
export function teamPeeks(rows: Record<string, unknown>[], team: object): Record<string, Peek> {
	const all = team as Record<string, unknown>;
	return seasonPeeks(
		rows,
		(
			[
				["Games", "gamesPlayed", "gamesPlayed", "TeamAppearance-Icon"],
				["Wins", "wins", "wins", "Win-Icon"],
				["Goals", "goalsScored", "goalsScored", "Goals-Icon"],
				["Clean Sheets", "cleanSheets", "teamCleanSheets", "CleanSheet-Icon"],
			] as const
		).map(([key, whole, part, icon]) => ({ key, label: key, icon: statIconSrc(icon, true), total: num(all[whole]), of: (row) => num(row[part] ?? row[whole]) })),
	);
}
