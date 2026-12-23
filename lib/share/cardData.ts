import type { ShareCardId } from "@/lib/share/cards";

type Raw = Record<string, unknown>;

export type CardContent =
	| { kind: "tiles"; tiles: { label: string; value: string }[] }
	| { kind: "bars"; bars: { label: string; value: number; secondary: number }[]; legend: [string, string]; hidden: number }
	| { kind: "form"; average: string; matches: { rating: number; result: string; opposition: string; extra: string }[] }
	| { kind: "list"; tiles: { label: string; value: string }[]; rows: { title: string; detail: string }[]; hidden: number };

const num = (value: unknown): number => {
	const parsed = Number(value ?? 0);
	return Number.isFinite(parsed) ? parsed : 0;
};
const whole = (value: unknown): string => Math.round(num(value)).toLocaleString("en-GB");
const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

export const MAX_BARS = 10;
export const MAX_ROWS = 6;

export function keyPerformance(player: Raw): CardContent | null {
	if (num(player.appearances) === 0) return null;
	const isKeeper = num(player.gk) > Math.max(num(player.def), num(player.mid), num(player.fwd));
	const tiles = [
		{ label: "Appearances", value: whole(player.appearances) },
		...(isKeeper
			? [
					{ label: "Clean sheets", value: whole(player.cleanSheets) },
					{ label: "Saves", value: whole(player.saves) },
					{ label: "Goals conceded", value: whole(player.conceded) },
				]
			: [
					{ label: "Goals", value: whole(player.allGoalsScored) },
					{ label: "Assists", value: whole(player.assists) },
					{ label: "Clean sheets", value: whole(player.cleanSheets) },
				]),
		{ label: "Man of the match", value: whole(player.mom) },
		{ label: "Minutes", value: whole(player.minutes) },
		{ label: "Fantasy points", value: whole(player.fantasyPoints) },
		{ label: "Games won", value: `${whole(player.gamesPercentWon)}%` },
	];
	return { kind: "tiles", tiles };
}

export function seasons(rows: Raw[]): CardContent | null {
	const played = rows.filter((row) => num(row.appearances) > 0);
	if (played.length === 0) return null;
	const shown = played.slice(-MAX_BARS);
	return {
		kind: "bars",
		legend: ["Appearances", "Goals"],
		hidden: played.length - shown.length,
		bars: shown.map((row) => ({
			// "2024/25" -> "24/25", so ten labels fit side by side
			label: String(row.season).replace(/^20(\d\d)[/-](?:20)?(\d\d)$/, "$1/$2"),
			value: num(row.appearances),
			secondary: num(row.goals) + num(row.penaltiesScored),
		})),
	};
}

/** Newest match first in, oldest first out, so the chart reads left to right. */
export function form(matches: Raw[]): CardContent | null {
	if (matches.length === 0) return null;
	const rated = matches.slice(0, 10).reverse();
	const ratings = rated.map((match) => num(match.displayScore));
	return {
		kind: "form",
		average: (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1),
		matches: rated.map((match, index) => {
			const goals = num(match.goals) + num(match.penaltiesScored);
			const assists = num(match.assists);
			return {
				rating: ratings[index],
				result: String(match.result ?? "").slice(0, 1).toUpperCase(),
				opposition: String(match.opposition ?? ""),
				extra: [goals && plural(goals, "goal"), assists && plural(assists, "assist")].filter(Boolean).join(", "),
			};
		}),
	};
}

export function awards(counts: Raw, history: Raw[], captaincies: Raw[]): CardContent | null {
	const tiles = [
		{ label: "Team of the week", value: num(counts.totwCount) },
		{ label: "Star man", value: num(counts.starManCount) },
		{ label: "Player of the month", value: num(counts.playerOfMonthFirstCount) },
		{ label: "Team of the season", value: num(counts.totsCount) },
	].filter((tile) => tile.value > 0);
	const rows = [
		...history.map((award) => ({ title: String(award.awardName ?? award.award ?? "Award"), detail: String(award.season ?? "") })),
		...captaincies.map((captaincy) => ({ title: /captain/i.test(String(captaincy.team)) ? String(captaincy.team) : `${String(captaincy.team ?? "Team")} Captain`, detail: String(captaincy.season ?? "") })),
	].sort((a, b) => b.detail.localeCompare(a.detail));
	if (tiles.length === 0 && rows.length === 0) return null;
	return {
		kind: "list",
		tiles: tiles.map((tile) => ({ label: tile.label, value: whole(tile.value) })),
		rows: rows.slice(0, MAX_ROWS),
		hidden: Math.max(0, rows.length - MAX_ROWS),
	};
}

type Filters = {
	timeRange?: { type?: string; seasons?: string[]; beforeDate?: string; afterDate?: string; startDate?: string; endDate?: string };
	teams?: string[];
	location?: string[];
	opposition?: { mode?: string; searchTerm?: string };
	competition?: { mode?: string; types?: string[]; searchTerm?: string };
	result?: string[];
	position?: string[];
};

/** One line saying which games the numbers cover, so a filtered card is never mistaken for a career total. */
export function filterSummary(filters: Filters, card: ShareCardId): string {
	if (card === "awards") return "All time";
	const list = (values: string[] | undefined, noun: string) =>
		!values?.length ? "" : values.length <= 2 ? values.join(" & ") : `${values.length} ${noun}`;
	const { timeRange, opposition, competition } = filters;
	const parts: string[] = [];
	if (timeRange?.type === "season" && timeRange.seasons?.length) parts.push(list(timeRange.seasons, "seasons"));
	else if (timeRange?.type === "beforeDate") parts.push(`Before ${timeRange.beforeDate}`);
	else if (timeRange?.type === "afterDate") parts.push(`Since ${timeRange.afterDate}`);
	else if (timeRange?.type === "betweenDates") parts.push(`${timeRange.startDate} to ${timeRange.endDate}`);
	else parts.push("All time");
	parts.push(list(filters.teams, "teams"));
	if (filters.location?.length === 1) parts.push(`${filters.location[0]} games`);
	if (opposition?.mode !== "all" && opposition?.searchTerm) parts.push(`v ${opposition.searchTerm}`);
	if (competition?.mode === "individual") parts.push(competition.searchTerm ?? "");
	else if ((competition?.types?.length ?? 3) < 3) parts.push(list(competition?.types, "competition types"));
	if ((filters.result?.length ?? 3) < 3) parts.push(list(filters.result?.map((result) => ({ Win: "Wins", Draw: "Draws", Loss: "Losses" })[result] ?? result), "results"));
	if ((filters.position?.length ?? 4) < 4) parts.push(list(filters.position, "positions"));
	const text = parts.filter(Boolean).join(" · ");
	return text.length > 70 ? `${text.slice(0, 69).trimEnd()}…` : text;
}
