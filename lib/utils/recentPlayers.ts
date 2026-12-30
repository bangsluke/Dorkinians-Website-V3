export const RECENT_PLAYERS_KEY = "dorkinians-recent-players";
/** Always the same empty list, so React can tell that nothing has changed. */
export const EMPTY_RECENT_PLAYERS: string[] = [];

/** The players last chosen on this device, latest first. */
export function readRecentPlayers(): string[] {
	if (typeof window === "undefined") return EMPTY_RECENT_PLAYERS;
	try {
		const players = JSON.parse(localStorage.getItem(RECENT_PLAYERS_KEY) ?? "null");
		return Array.isArray(players) ? players : EMPTY_RECENT_PLAYERS;
	} catch {
		return EMPTY_RECENT_PLAYERS;
	}
}
