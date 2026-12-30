import { statObject } from "@/config-and-release/config";
import { TeamMappingUtils } from "@/lib/services/chatbotUtils/teamMappingUtils";
import type { PlayerData } from "@/lib/stores/navigation";

export type Winner = "first" | "second" | "level";

/** A number from whatever the database sent, including its own whole-number objects. */
export function toNumber(val: unknown): number {
	if (val === null || val === undefined) return 0;
	if (typeof val === "object") {
		const o = val as { toNumber?: () => number; low?: number; high?: number };
		if (typeof o.toNumber === "function") return o.toNumber();
		if ("low" in o && "high" in o) return (o.low || 0) + (o.high || 0) * 4294967296;
	}
	const num = Number(val);
	return Number.isNaN(num) ? 0 : num;
}

export function getStatValue(playerData: PlayerData | null, statKey: string): number {
	const stat = statObject[statKey as keyof typeof statObject];
	if (!playerData || !stat) return 0;
	return toNumber(playerData[stat.statName as keyof PlayerData]);
}

/** Minutes for each of something: nought means it has never happened, which is the worst there is and not the best. */
const NEVER_AT_ZERO = new Set(["MperG", "MperCLS"]);

const better = (first: number, second: number): Winner => (first === second ? "level" : first > second ? "first" : "second");

/** Who is better on one stat. The two about teams go by how high the team is. */
export function statWinner(statKey: string, higherIsBetter: boolean, first: PlayerData | null, second: PlayerData | null): Winner {
	if (statKey === "MostPlayedForTeam" || statKey === "MostScoredForTeam") {
		const team = (d: PlayerData | null): string => (statKey === "MostPlayedForTeam" ? d?.mostPlayedForTeam : d?.mostScoredForTeam) || "";
		return better(-TeamMappingUtils.getTeamPriority(team(first)), -TeamMappingUtils.getTeamPriority(team(second)));
	}
	const a = getStatValue(first, statKey);
	const b = getStatValue(second, statKey);
	if (NEVER_AT_ZERO.has(statKey) && (a === 0) !== (b === 0)) return a === 0 ? "second" : "first";
	return higherIsBetter ? better(a, b) : better(-a, -b);
}

/** Each stat won is a goal. Stats they are level on are no one's. */
export function finalScore(winners: readonly Winner[]): { first: number; second: number; level: number } {
	const count = (w: Winner): number => winners.filter((x) => x === w).length;
	return { first: count("first"), second: count("second"), level: count("level") };
}
