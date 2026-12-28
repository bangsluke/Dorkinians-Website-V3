"use client";

import { useEffect, useState } from "react";
import RollingNumber from "@/components/motion/RollingNumber";
import type { PlayerFilters, StatsSubPage } from "@/lib/stores/navigation";
import type { GamesScope } from "@/lib/stats/gamesCountQuery";
import { useMatchday } from "@/lib/motion/preference";
import { safeLocalStorageGet } from "@/lib/utils/pwaDebug";

const WAIT_MS = 220;
const known = new Map<string, number>();

/** Whose games the page counts. Team Stats remembers the team last looked at for each player. */
function scopeFor(page: StatsSubPage, player: string | null): GamesScope | null {
	if (page === "club-stats") return { scope: "club" };
	if (!player) return null;
	if (page !== "team-stats") return { scope: "player", playerName: player };
	const teamName = safeLocalStorageGet(`team-stats-selected-team-${player}`);
	return teamName ? { scope: "team", teamName } : null;
}

/** How many games the filters being chosen would leave, or null while there is no answer to give. Off for devices without the release. */
export function useGamesLeft({ filters, page, player, ready }: { filters: PlayerFilters | null; page: StatsSubPage; player: string | null; ready: boolean }): number | null {
	const matchday = useMatchday();
	const [answer, setAnswer] = useState<{ scope: string; games: number } | null>(null);
	const scope = matchday && ready ? scopeFor(page, player) : null;
	const scopeKey = JSON.stringify(scope);
	const key = scope && filters ? JSON.stringify({ ...scope, filters }) : null;

	useEffect(() => {
		if (!key) return;
		const stop = new AbortController();
		const timer = setTimeout(
			async () => {
				try {
					let games = known.get(key);
					if (games === undefined) {
						const res = await fetch("/api/games-count", { method: "POST", headers: { "Content-Type": "application/json" }, body: key, signal: stop.signal });
						const data = res.ok ? ((await res.json()) as { games?: unknown }) : null;
						if (typeof data?.games !== "number") throw new Error("no count");
						games = data.games;
						known.set(key, games);
					}
					if (!stop.signal.aborted) setAnswer({ scope: scopeKey, games });
				} catch {
					// A wrong number would be worse than none: the button goes back to its usual words.
					if (!stop.signal.aborted) setAnswer(null);
				}
			},
			known.has(key) ? 0 : WAIT_MS,
		);
		return () => {
			clearTimeout(timer);
			stop.abort();
		};
	}, [key, scopeKey]);

	return key && answer?.scope === scopeKey ? answer.games : null;
}

/** "Show 61 games", or null to keep the usual words. */
export function showGamesLabel(games: number | null): string | null {
	return games === null ? null : `Show ${games.toLocaleString("en-GB")} ${games === 1 ? "game" : "games"}`;
}

/** The scoreboard at the top of the filter panel. */
export default function GamesLeft({ games }: { games: number | null }) {
	if (games === null) return null;
	return (
		<div className='mo-games-left' data-testid='games-left' role='status'>
			<b key={games}>
				<RollingNumber value={games.toLocaleString("en-GB")} />
			</b>
			<span>{games === 1 ? "game matches" : "games match"}</span>
		</div>
	);
}
