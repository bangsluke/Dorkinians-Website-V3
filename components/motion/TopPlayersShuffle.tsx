"use client";

import { useState, type ReactNode } from "react";
import TopPlayersTable from "@/components/stats/TopPlayersTable";
import { useMatchday } from "@/lib/motion/preference";
import type { TopPlayer, TopPlayersStatType } from "@/lib/stats/topPlayersUtils";

type Settled = { players: TopPlayer[]; statType: TopPlayersStatType };

/**
 * Keeps the last Top 5 on screen while the next one loads, so rows climb and drop into their new places
 * instead of being swapped for a skeleton. The skeleton still shows the first time.
 */
export default function TopPlayersShuffle({ loading, players, statType, highlightPlayerName, skeleton }: Settled & { loading: boolean; highlightPlayerName?: string | null; skeleton: ReactNode }) {
	const matchday = useMatchday();
	const [settled, setSettled] = useState<Settled | null>(null);
	// `loading` only turns on after the choice has changed, so new rows are what marks the pair as settled.
	if (!loading && players.length > 0 && settled?.players !== players) setSettled({ players, statType });
	if (!matchday) return loading ? skeleton : <TopPlayersTable players={players} statType={statType} highlightPlayerName={highlightPlayerName} />;
	if (!settled) return loading ? skeleton : <TopPlayersTable players={players} statType={statType} highlightPlayerName={highlightPlayerName} />;
	return (
		<div aria-busy={loading || undefined}>
			<TopPlayersTable players={settled.players} statType={settled.statType} highlightPlayerName={highlightPlayerName} />
		</div>
	);
}
