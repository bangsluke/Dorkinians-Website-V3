// Shared utility for calculating fantasy points breakdown

export interface FTPBreakdown {
	stat: string;
	value: number | string;
	points: number;
	show: boolean;
}

export interface MatchDetailForFTP {
	class?: string;
	min?: number;
	mom?: boolean;
	goals?: number;
	assists?: number;
	conceded?: number;
	cleanSheets?: number;
	yellowCards?: number;
	redCards?: number;
	saves?: number;
	ownGoals?: number;
	penaltiesScored?: number;
	penaltiesMissed?: number;
	penaltiesConceded?: number;
	penaltiesSaved?: number;
}

// Calculate FTP breakdown for a single match
export function calculateFTPBreakdown(match: MatchDetailForFTP): FTPBreakdown[] {
	const playerClass = match.class;
	const breakdown: FTPBreakdown[] = [];

	// Minutes played (always show if player appeared)
	const minutes = match.min || 0;
	const minutesPoints = minutes >= 60 ? 2 : minutes > 0 ? 1 : 0;
	breakdown.push({
		stat: "Minutes played",
		value: minutes,
		points: minutesPoints,
		show: true,
	});

	// Man of the Match
	const mom = match.mom ? 1 : 0;
	breakdown.push({
		stat: "Man of the Match",
		value: mom,
		points: mom * 3,
		show: mom > 0,
	});

	// Goals scored (including penalties)
	const goals = (match.goals || 0) + (match.penaltiesScored || 0);
	let goalMultiplier = 0;
	if (playerClass === "GK" || playerClass === "DEF") {
		goalMultiplier = 6;
	} else if (playerClass === "MID") {
		goalMultiplier = 5;
	} else if (playerClass === "FWD") {
		goalMultiplier = 4;
	}
	breakdown.push({
		stat: "Goals scored",
		value: goals,
		points: goals * goalMultiplier,
		show: goals > 0,
	});

	// Assists
	const assists = match.assists || 0;
	breakdown.push({
		stat: "Assists",
		value: assists,
		points: assists * 3,
		show: assists > 0,
	});

	// Clean Sheets / Goals Conceded
	const conceded = match.conceded || 0;
	const cleanSheets = match.cleanSheets || 0;

	if (conceded === 0 && cleanSheets > 0) {
		// Show clean sheet
		let cleanSheetMultiplier = 0;
		if (playerClass === "GK" || playerClass === "DEF") {
			cleanSheetMultiplier = 4;
		} else if (playerClass === "MID") {
			cleanSheetMultiplier = 1;
		}
		breakdown.push({
			stat: "Clean Sheets",
			value: cleanSheets,
			points: cleanSheets * cleanSheetMultiplier,
			show: cleanSheets > 0,
		});
	} else if (conceded > 0) {
		// Show goals conceded (only for GK and DEF)
		if (playerClass === "GK" || playerClass === "DEF") {
			breakdown.push({
				stat: "Goals Conceded",
				value: conceded,
				points: Math.round(conceded * -0.5),
				show: true,
			});
		}
	}

	// Yellow Cards
	const yellowCards = match.yellowCards || 0;
	breakdown.push({
		stat: "Yellow Cards",
		value: yellowCards,
		points: yellowCards * -1,
		show: yellowCards > 0,
	});

	// Red Cards
	const redCards = match.redCards || 0;
	breakdown.push({
		stat: "Red Cards",
		value: redCards,
		points: redCards * -3,
		show: redCards > 0,
	});

	// Saves (for goalkeepers)
	// Calculate points per match: floor(saves/3)
	const saves = match.saves || 0;
	breakdown.push({
		stat: "Saves",
		value: saves,
		points: Math.floor(saves / 3),
		show: saves > 0,
	});

	// Own Goals
	const ownGoals = match.ownGoals || 0;
	breakdown.push({
		stat: "Own Goals",
		value: ownGoals,
		points: ownGoals * -2,
		show: ownGoals > 0,
	});

	// Penalties Missed
	const penaltiesMissed = match.penaltiesMissed || 0;
	breakdown.push({
		stat: "Penalties Missed",
		value: penaltiesMissed,
		points: penaltiesMissed * -2,
		show: penaltiesMissed > 0,
	});

	// Penalties Conceded
	const penaltiesConceded = match.penaltiesConceded || 0;
	breakdown.push({
		stat: "Penalties Conceded",
		value: penaltiesConceded,
		points: 0,
		show: penaltiesConceded > 0,
	});

	// Penalties Saved
	const penaltiesSaved = match.penaltiesSaved || 0;
	breakdown.push({
		stat: "Penalties Saved",
		value: penaltiesSaved,
		points: penaltiesSaved * 5,
		show: penaltiesSaved > 0,
	});

	return breakdown;
}

export type PointsLine = { stat: string; count: number; points: number; /** How the points were worked out, in words: "4 × 5 points". */ working?: string };

/** What each thing is worth, for the three kinds of position. Kept in step with calculateFTPBreakdown by a test. */
export const POINTS_WORTH: { what: string; back: number; mid: number; front: number }[] = [
	{ what: "60 minutes or more", back: 2, mid: 2, front: 2 },
	{ what: "Under 60 minutes", back: 1, mid: 1, front: 1 },
	{ what: "Goal", back: 6, mid: 5, front: 4 },
	{ what: "Assist", back: 3, mid: 3, front: 3 },
	{ what: "Clean sheet", back: 4, mid: 1, front: 0 },
	{ what: "Man of the Match", back: 3, mid: 3, front: 3 },
	{ what: "Every 3 saves", back: 1, mid: 1, front: 1 },
	{ what: "Penalty saved", back: 5, mid: 5, front: 5 },
	{ what: "Every 2 conceded", back: -1, mid: 0, front: 0 },
	{ what: "Yellow card", back: -1, mid: -1, front: -1 },
	{ what: "Red card", back: -3, mid: -3, front: -3 },
	{ what: "Own goal", back: -2, mid: -2, front: -2 },
	{ what: "Penalty missed", back: -2, mid: -2, front: -2 },
];

const POSITION: Record<string, string> = { GK: "in goal", DEF: "in defence", MID: "in midfield", FWD: "up front" };
const times = (n: number, each: number): string => `${n} × ${each} ${Math.abs(each) === 1 ? "point" : "points"}`;

/** Where a player's points came from over any number of games, most first and anything lost at the end. Minutes are counted in games. */
export function pointsBySource(matches: readonly MatchDetailForFTP[]): PointsLine[] {
	const lines = new Map<string, PointsLine & { long: number; short: number; groups: Map<string, { n: number; each: number; where: Set<string> }> }>();
	for (const match of matches) {
		for (const { stat, value, points } of calculateFTPBreakdown(match)) {
			const line = lines.get(stat) ?? { stat, count: 0, points: 0, long: 0, short: 0, groups: new Map() };
			const n = Number(value);
			line.points += points;
			if (stat === "Minutes played") {
				line.count += n > 0 ? 1 : 0;
				if (n >= 60) line.long++;
				else if (n > 0) line.short++;
			} else if (n > 0) {
				line.count += n;
				const where = POSITION[match.class ?? ""] ?? "";
				const each = points / n;
				// The same rate counts as one sum wherever they played.
				const group = line.groups.get(String(each)) ?? { n: 0, each, where: new Set<string>() };
				group.n += n;
				if (where) group.where.add(where);
				line.groups.set(String(each), group);
			}
			lines.set(stat, line);
		}
	}
	return [...lines.values()]
		.filter((l) => l.points !== 0)
		.sort((a, b) => b.points - a.points)
		.map(({ stat, count, points, long, short, groups }) => {
			const sums = [...groups.values()];
			const working =
				stat === "Minutes played"
					? [long ? `${long} ${long === 1 ? "game" : "games"} of 60+ minutes × 2 points` : "", short ? `${short} shorter × 1 point` : ""].filter(Boolean).join(", ")
					: stat === "Saves"
						? `${count} saves, 1 point for every 3 in a game`
						: stat === "Goals Conceded"
							? `${count} conceded, -1 for every 2 in a game`
							: sums.length === 1
								? times(sums[0].n, sums[0].each)
								: sums.map((g) => `${times(g.n, g.each)} ${[...g.where].join(" or ")}`.trim()).join(", ");
			return { stat, count, points, working };
		});
}
