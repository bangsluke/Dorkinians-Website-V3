import { compareTierHighestFirst } from "@/lib/badges/evaluate";
import type { ShareCardId } from "@/lib/share/cards";
import { sortPartnershipRows } from "@/lib/stats/partnershipSort";

type Raw = Record<string, unknown>;

export type Tile = { label: string; value: string; note?: string };

export type CardContent =
	// `summary` replaces the line describing the filters, for a card that covers one game
	| { kind: "tiles"; tiles: Tile[]; headline?: string; summary?: string }
	| { kind: "versus"; names: [string, string]; rows: { label: string; values: [string, string]; better: 0 | 1 | null }[] }
	| { kind: "bars"; bars: { label: string; value: number; secondary: number }[]; legend: [string, string]; hidden: number }
	| { kind: "form"; average: string; matches: { rating: number; result: string; opposition: string; extra: string }[] }
	| { kind: "list"; tiles: { label: string; value: string }[]; rows: { title: string; detail: string }[]; /** Null for a "top" list, which never says how many it leaves out */ hidden: number | null };

const num = (value: unknown): number => {
	const parsed = Number(value ?? 0);
	return Number.isFinite(parsed) ? parsed : 0;
};
const whole = (value: unknown): string => Math.round(num(value)).toLocaleString("en-GB");
const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

export const MAX_BARS = 10;
export const MAX_ROWS = 6;
/** Lists without tiles above them have room for more */
export const MAX_TOP_ROWS = 8;

const mostlyKeeper = (player: Raw): boolean => num(player.gk) > Math.max(num(player.def), num(player.mid), num(player.fwd));

export function keyPerformance(player: Raw): CardContent | null {
	if (num(player.appearances) === 0) return null;
	const isKeeper = mostlyKeeper(player);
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

export function badges(data: Raw): CardContent | null {
	const earned = ((data.earned as Raw[]) ?? []).map((badge) => ({ title: String(badge.badgeName ?? ""), key: String(badge.badgeKey ?? ""), tier: String(badge.tier ?? "") }));
	if (earned.length === 0) return null;
	const achievers = (data.achieverCountsByBadgeKey as Record<string, number> | undefined) ?? {};
	const capital = (tier: string) => tier.charAt(0).toUpperCase() + tier.slice(1);
	// Within a tier, the badges fewest players hold come first
	const best = [...earned].sort((a, b) => compareTierHighestFirst(a.tier, b.tier) || num(achievers[a.key]) - num(achievers[b.key]) || a.title.localeCompare(b.title));
	return {
		kind: "list",
		tiles: [
			{ label: "Badges earned", value: whole(earned.length) },
			{ label: "Highest tier", value: capital(best[0].tier) },
		],
		rows: best.slice(0, MAX_ROWS).map((badge) => ({ title: badge.title, detail: capital(badge.tier) })),
		hidden: Math.max(0, earned.length - MAX_ROWS),
	};
}

/** Same list and order as "Best win rate" on the Stats page. */
export function partnerships(player: Raw): CardContent | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(String(player.partnershipsTopJson ?? "[]"));
	} catch {
		return null;
	}
	const rows = (Array.isArray(parsed) ? (parsed as Raw[]) : [])
		.map((row) => ({ name: String(row.name ?? ""), winRate: num(row.winRate), matches: num(row.matches) }))
		.filter((row) => row.name && row.matches >= 5);
	if (rows.length === 0) return null;
	return {
		kind: "list",
		tiles: [],
		rows: sortPartnershipRows(rows, "bestWinRate")
			.slice(0, MAX_TOP_ROWS)
			.map((row, index) => ({ title: `${index + 1}. ${row.name}`, detail: `${Math.round(row.winRate * 10) / 10}% won · ${plural(row.matches, "game")}` })),
		hidden: null,
	};
}

export function comparison(names: [string, string], first: Raw, second: Raw): CardContent | null {
	if (num(first.appearances) === 0 || num(second.appearances) === 0) return null;
	const keepers = mostlyKeeper(first) || mostlyKeeper(second);
	const stats: [string, string, string?][] = [
		["Appearances", "appearances"],
		["Goals", "allGoalsScored"],
		["Assists", "assists"],
		["Man of the match", "mom"],
		["Games won", "gamesPercentWon", "%"],
		["Clean sheets", "cleanSheets"],
		keepers ? ["Saves", "saves"] : ["Minutes", "minutes"],
		["Fantasy points", "fantasyPoints"],
	];
	return {
		kind: "versus",
		names,
		rows: stats.map(([label, key, unit = ""]) => {
			const values: [string, string] = [whole(first[key]), whole(second[key])];
			// Compare what is printed, so two equal numbers never have a winner
			const difference = Math.round(num(first[key])) - Math.round(num(second[key]));
			return { label, values: [values[0] + unit, values[1] + unit], better: difference === 0 ? null : difference > 0 ? 0 : 1 };
		}),
	};
}

const STREAKS: [string, string][] = [
	["Appearances", "Appearance"],
	["Wins", "Win"],
	["Unbeaten", "Unbeaten"],
	["Goal or assist", "GoalInvolvement"],
	["Scoring", "Scoring"],
	["Assists", "Assist"],
	["Clean sheets", "CleanSheet"],
	["Starts", "Start"],
	["Man of the match", "Mom"],
	["No cards", "Discipline"],
	["85+ minutes", "FullMatch"],
];

export function streaks(data: Raw, filters: Filters): CardContent | null {
	// A range that ends in the past has no "now"
	const reachesToday = !filters.timeRange?.type || ["allTime", "afterDate"].includes(filters.timeRange.type);
	const tiles = STREAKS.map(([label, key]) => ({ label, best: num(data[`allTimeBest${key}Streak`]), now: num(data[`current${key}Streak`]) }))
		.filter((streak) => streak.best > 0)
		.slice(0, 8)
		.map(({ label, best, now }) => ({ label, value: whole(best), ...(reachesToday && { note: `Now: ${whole(now)}` }) }));
	return tiles.length === 0 ? null : { kind: "tiles", tiles };
}

export function opponents(records: Raw[]): CardContent | null {
	if (records.length === 0) return null;
	return {
		kind: "list",
		tiles: [],
		rows: [...records]
			.sort((a, b) => num(b.games) - num(a.games) || num(b.wins) - num(a.wins) || String(a.opposition).localeCompare(String(b.opposition)))
			.slice(0, MAX_TOP_ROWS)
			.map((row) => ({ title: String(row.opposition), detail: `${plural(num(row.games), "game")} · W${num(row.wins)} D${num(row.draws)} L${num(row.losses)}` })),
		hidden: null,
	};
}

export function teams(rows: Raw[]): CardContent | null {
	const played = rows.filter((row) => num(row.appearances) > 0);
	if (played.length === 0) return null;
	return {
		kind: "bars",
		legend: ["Appearances", "Goals"],
		hidden: 0,
		bars: played.map((row) => ({ label: String(row.team), value: num(row.appearances), secondary: num(row.goals) + num(row.penaltiesScored) })),
	};
}

export function match(game: Raw | null): CardContent | null {
	if (!game) return null;
	const word = { W: "Won", D: "Drew", L: "Lost" }[String(game.result ?? "").slice(0, 1).toUpperCase()] ?? "Played";
	const score = game.goalsFor == null || game.goalsAgainst == null ? "" : ` ${num(game.goalsFor)}-${num(game.goalsAgainst)}`;
	// A level score with a winner was settled by a shootout
	const shootout = score && num(game.goalsFor) === num(game.goalsAgainst) && (word === "Won" || word === "Lost") ? " on pens" : "";
	const date = new Date(String(game.date));
	const keeper = game.position === "GK";
	const tiles: Tile[] = [
		{ label: "Match rating", value: game.matchRating == null ? "-" : num(game.matchRating).toFixed(1) },
		keeper ? { label: "Saves", value: whole(game.saves) } : { label: "Goals", value: whole(num(game.goals) + num(game.penaltiesScored)) },
		{ label: "Assists", value: whole(game.assists) },
		{ label: "Minutes", value: whole(game.minutes) },
		{ label: "Fantasy points", value: whole(game.fantasyPoints) },
	];
	if (num(game.mom) > 0) tiles.push({ label: "Man of the match", value: "Yes" });
	else if (num(game.cleanSheets) > 0) tiles.push({ label: "Clean sheet", value: "Yes" });
	return {
		kind: "tiles",
		tiles,
		headline: `${word}${score}${shootout} v ${String(game.opposition ?? "")}`,
		summary: [
			Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
			game.team,
			game.homeOrAway,
			game.compType,
		]
			.filter(Boolean)
			.join(" · "),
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
	if (card === "awards" || card === "badges") return "All time";
	const list = (values: string[] | undefined, noun: string) =>
		!values?.length ? "" : values.length <= 2 ? values.join(" & ") : `${values.length} ${noun}`;
	const { timeRange, opposition, competition } = filters;
	const parts: string[] = [];
	// The season card always shows every season, like the chart on the Stats page
	if (card === "seasons" && timeRange?.type === "season") parts.push("All seasons");
	else if (timeRange?.type === "season" && timeRange.seasons?.length) parts.push(list(timeRange.seasons, "seasons"));
	else if (timeRange?.type === "beforeDate") parts.push(`Before ${timeRange.beforeDate}`);
	else if (timeRange?.type === "afterDate") parts.push(`Since ${timeRange.afterDate}`);
	else if (timeRange?.type === "betweenDates") parts.push(`${timeRange.startDate} to ${timeRange.endDate}`);
	else parts.push("All time");
	// Likewise the team card always shows every team
	parts.push(card === "teams" ? (filters.teams?.length ? "All teams" : "") : list(filters.teams, "teams"));
	if (filters.location?.length === 1) parts.push(`${filters.location[0]} games`);
	if (opposition?.mode !== "all" && opposition?.searchTerm) parts.push(`v ${opposition.searchTerm}`);
	if (competition?.mode === "individual") parts.push(competition.searchTerm ?? "");
	else if ((competition?.types?.length ?? 3) < 3) parts.push(list(competition?.types, "competition types"));
	if ((filters.result?.length ?? 3) < 3) parts.push(list(filters.result?.map((result) => ({ Win: "Wins", Draw: "Draws", Loss: "Losses" })[result] ?? result), "results"));
	if ((filters.position?.length ?? 4) < 4) parts.push(list(filters.position, "positions"));
	const text = parts.filter(Boolean).join(" · ");
	return text.length > 70 ? `${text.slice(0, 69).trimEnd()}…` : text;
}
