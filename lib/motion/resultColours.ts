export type Outcome = "W" | "D" | "L";

/** One meaning for each colour, on every page: green won, gold drew, grey lost. The same three are in app/house.css as --won, --drew and --lost. */
export const RESULT_COLOURS: Record<Outcome, string> = { W: "#23a94f", D: "#c9b93a", L: "#76817c" };

/** What devices on an older version still show. */
const BEFORE: Record<Outcome, string> = { W: "#22c55e", D: "#60a5fa", L: "#ef4444" };

export function resultColour(outcome: string, matchday: boolean): string {
	return (matchday ? RESULT_COLOURS : BEFORE)[outcome as Outcome];
}
