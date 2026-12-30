export type StripGame = { id: string; date: string; home: boolean | null; opposition: string; result: string; status?: string; scored: number; conceded: number; rating: number | null; goals: number };
export type SeasonOfGames = { season: string; games: StripGame[] };

const num = (v: unknown): number => {
	const n = Number(typeof v === "object" && v && "toNumber" in v ? (v as { toNumber: () => number }).toNumber() : (v ?? 0));
	return Number.isFinite(n) ? n : 0;
};

/** Rows from the database, already in order, into one list per season. Seasons may be written either way (2024/25 or 2024-25). */
export function groupSeasonGames(rows: Record<string, unknown>[]): SeasonOfGames[] {
	const seasons = new Map<string, StripGame[]>();
	for (const row of rows) {
		const season = String(row.season ?? "").replace("-", "/");
		const games = seasons.get(season) ?? [];
		games.push({
			id: String(row.id ?? ""),
			date: String(row.date ?? ""),
			home: row.homeOrAway ? /^h/i.test(String(row.homeOrAway).trim()) : null,
			opposition: String(row.opposition ?? ""),
			result: String(row.result ?? "").trim().charAt(0).toUpperCase(),
			status: row.status ? String(row.status) : undefined,
			scored: num(row.scored),
			conceded: num(row.conceded),
			rating: row.rating == null ? null : Math.round(num(row.rating) * 10) / 10,
			goals: num(row.goals),
		});
		seasons.set(season, games);
	}
	return [...seasons].map(([season, games]) => ({ season, games }));
}

export function recordOf(games: { result: string }[]): Record<"W" | "D" | "L", number> {
	const record = { W: 0, D: 0, L: 0 };
	for (const { result } of games) if (result === "W" || result === "D" || result === "L") record[result]++;
	return record;
}

/** "2026-09-12" as "12 Sep", the same wherever it is read. Nothing for a date that is not one. */
export function dayOf(date: string | undefined): string {
	const at = new Date(`${(date ?? "").slice(0, 10)}T00:00:00Z`);
	return Number.isNaN(at.getTime()) ? "" : at.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).replace("Sept", "Sep");
}
