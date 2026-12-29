export type StripGame = { id: string; opposition: string; result: string; scored: number; conceded: number; rating: number | null; goals: number };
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
			opposition: String(row.opposition ?? ""),
			result: String(row.result ?? "").trim().charAt(0).toUpperCase(),
			scored: num(row.scored),
			conceded: num(row.conceded),
			rating: row.rating == null ? null : Math.round(num(row.rating) * 10) / 10,
			goals: num(row.goals),
		});
		seasons.set(season, games);
	}
	return [...seasons].map(([season, games]) => ({ season, games }));
}
