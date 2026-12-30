/** A game settled on penalties is kept as its level score with a win or a loss. The shootout itself is only in the status: "Won on Pens (4-3)". */
export type ScoredGame = { result: unknown; ours: unknown; theirs: unknown; status?: unknown };

const letterOf = (result: unknown): string => String(result ?? "").trim().charAt(0).toUpperCase();

/** Only a shootout gives a level game a winner. */
export function wentToPens({ result, ours, theirs }: ScoredGame): boolean {
	return ours != null && theirs != null && Number(ours) === Number(theirs) && ["W", "L"].includes(letterOf(result));
}

/** The shootout as us first, whichever way round it was written down. Nothing if the score was not kept. */
export function pensScore(result: unknown, status: unknown): string {
	const found = /\bpen[^\d]*(\d+)\s*-\s*(\d+)/i.exec(String(status ?? ""));
	if (!found) return "";
	const [low, high] = [Number(found[1]), Number(found[2])].sort((a, b) => a - b);
	return letterOf(result) === "W" ? `${high}-${low}` : `${low}-${high}`;
}

/** "4-3 pens", or just "pens" without a shootout score. Nothing for any other game. */
export function pensText(game: ScoredGame): string {
	return wentToPens(game) ? `${pensScore(game.result, game.status)} pens`.trim() : "";
}

/** "Won 4-3 on pens", where there is room to say so. */
export function pensSentence(game: ScoredGame): string {
	if (!wentToPens(game)) return "";
	return [letterOf(game.result) === "W" ? "Won" : "Lost", pensScore(game.result, game.status), "on pens"].filter(Boolean).join(" ");
}

/** "W 1-1" as "W 1-1 (4-3 pens)". Any other score comes back as it was. */
export function withPens(score: string, game: ScoredGame): string {
	const pens = pensText(game);
	return pens ? `${score} (${pens})` : score;
}

/** The same for a result that is already written out, "W 1-1". */
export function summaryWithPens(summary: unknown, result: unknown, status: unknown): string | null {
	const written = String(summary ?? "").trim();
	if (!written) return null;
	const found = /(\d+)\s*-\s*(\d+)/.exec(written);
	return found ? withPens(written, { result: letterOf(result) ? result : written, ours: found[1], theirs: found[2], status }) : written;
}
