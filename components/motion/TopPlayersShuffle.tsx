"use client";

import { useEffect, useState, type ReactNode } from "react";
import Ball from "@/components/motion/Ball";
import Reveal from "@/components/motion/Reveal";
import { bestTag } from "@/components/motion/SpringBar";
import TopFive, { slamAt } from "@/components/motion/TopFive";
import TopPlayersTable from "@/components/stats/TopPlayersTable";
import { useMatchday } from "@/lib/motion/preference";
import { nextReplay } from "@/lib/motion/seen";
import { formatStatValue, getStatTypeLabel, type TopPlayer, type TopPlayersStatType } from "@/lib/stats/topPlayersUtils";

type Settled = { players: TopPlayer[]; statType: TopPlayersStatType };
type TopPlayersShuffleProps = Settled & {
	loading: boolean;
	highlightPlayerName?: string | null;
	skeleton: ReactNode;
	/** Whose Top 5 this is, so each one counts down once per visit. */
	playKey: string;
};

/** Coming first is only a win when more of the stat is a good thing, and there is some of it. */
function isWin(player: TopPlayer, statType: TopPlayersStatType): boolean {
	return bestTag(getStatTypeLabel(statType)) === "Best" && Number.parseFloat(String(formatStatValue(player, statType)).replace(/,/g, "")) > 0;
}

const QUICK_MS = 330;

/** Another stat was chosen. A ball runs along the top at once; the old names only make way for a sketch if the wait is long enough to see one. */
function Changing({ old, skeleton }: { old: ReactNode; skeleton: ReactNode }) {
	const [long, setLong] = useState(false);
	useEffect(() => {
		const t = setTimeout(() => setLong(true), QUICK_MS);
		return () => clearTimeout(t);
	}, []);
	return (
		<div className='mo-top5-wait' role='status' data-testid='top5-changing'>
			<span className='sr-only'>Getting the new top five</span>
			<i aria-hidden='true'>
				<Ball size={18} />
			</i>
			<div aria-hidden='true' className={long ? undefined : "mo-top5-old"}>
				{long ? skeleton : old}
			</div>
		</div>
	);
}

/**
 * The Top 5. It counts down from fifth to first when it is scrolled to, and again for each stat chosen. The last one
 * makes way for a chalk one the moment another stat is chosen, while new filters slide the rows into their new places.
 */
export default function TopPlayersShuffle({ loading, players, statType, highlightPlayerName, skeleton, playKey }: TopPlayersShuffleProps) {
	const matchday = useMatchday();
	const [visit] = useState(nextReplay);
	const [settled, setSettled] = useState<(Settled & { run: number }) | null>(null);
	// `loading` only turns on after the choice has changed, so new rows are what marks the pair as settled.
	if (!loading && players.length > 0 && settled?.players !== players) {
		setSettled({ players, statType, run: settled ? settled.run + (settled.statType === statType ? 0 : 1) : 0 });
	}
	if (!matchday || !settled) return loading ? skeleton : <TopPlayersTable players={players} statType={statType} highlightPlayerName={highlightPlayerName} />;
	if (settled.statType !== statType && (loading || players === settled.players)) {
		return <Changing old={<TopPlayersTable players={settled.players} statType={settled.statType} highlightPlayerName={highlightPlayerName} />} skeleton={skeleton} />;
	}
	if (players.length === 0 && !loading) return <TopPlayersTable players={players} statType={statType} highlightPlayerName={highlightPlayerName} />;
	const gold = isWin(settled.players[0], settled.statType);
	const key = settled.run === 0 ? `top5:${playKey}` : `top5:${visit}:${settled.run}`;
	return (
		<div aria-busy={loading || undefined}>
			<Reveal key={key} playKey={key} length={slamAt(0, settled.players.length) + 1500} className='mo-top5'>
				<TopFive rows={settled.players.length} winner={gold}>
					<TopPlayersTable players={settled.players} statType={settled.statType} highlightPlayerName={highlightPlayerName} countdown={gold ? "gold" : "plain"} />
				</TopFive>
			</Reveal>
		</div>
	);
}
