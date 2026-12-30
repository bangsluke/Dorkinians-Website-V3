import type { PlayerData } from "@/lib/stores/navigation";

export type HeadlineFigure = { label: string; value: number; after?: string };

const FIGURES: readonly { label: string; from: keyof PlayerData; after?: string }[] = [
	{ label: "Games", from: "appearances" },
	{ label: "Goals", from: "allGoalsScored" },
	{ label: "Assists", from: "assists" },
	{ label: "Man of the Match", from: "mom" },
	{ label: "Clean sheets", from: "cleanSheets" },
	{ label: "Games won", from: "gamesPercentWon", after: "%" },
	{ label: "Minutes", from: "minutes" },
	{ label: "Fantasy points", from: "fantasyPoints" },
	{ label: "Seasons", from: "numberSeasonsPlayedFor" },
];

/** In order of importance, three to a row: a short screen shows only the first row or two. */
export const HEADLINE_LABELS: readonly string[] = FIGURES.map((f) => f.label);

/** What someone is welcomed back with. */
export function headlineFigures(player: PlayerData): HeadlineFigure[] {
	return FIGURES.map(({ label, from, after }) => {
		const value = Number(player[from]);
		return { label, value: Number.isFinite(value) ? Math.round(value) : 0, after };
	});
}
