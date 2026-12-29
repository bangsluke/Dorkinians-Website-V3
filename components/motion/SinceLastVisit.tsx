"use client";

import { useEffect, useState } from "react";
import Reveal from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { useMatchday } from "@/lib/motion/preference";
import { readSeen, statGains, writeSeen, type StatGain, type StatSnapshot } from "@/lib/motion/seen";
import { fetchPlayerStatsBootstrap } from "@/lib/utils/playerStatsBootstrapCache";

const TRACKED = [
	["appearances", "Apps"],
	["allGoalsScored", "Goals"],
	["assists", "Assists"],
	["mom", "MoM"],
	["cleanSheets", "Clean sheets"],
	["minutes", "Minutes"],
] as const;

/** Worked out once per player per page load, so going to another page and back does not lose it. */
const shownGains = new Map<string, StatGain[]>();

function snapshotOf(data: unknown): StatSnapshot {
	const d = (data ?? {}) as Record<string, unknown>;
	const out: StatSnapshot = {};
	for (const [key] of TRACKED) {
		const n = Number(d[key]);
		if (d[key] != null && Number.isFinite(n)) out[key] = n;
	}
	return out;
}

/** Shows what has gone up for this player since this device last looked. Nothing at all if nothing has. */
export default function SinceLastVisit({ playerName }: { playerName: string }) {
	const released = useMatchday();
	const [result, setResult] = useState<{ player: string; gains: StatGain[] } | null>(null);

	useEffect(() => {
		if (!released) return;
		let cancelled = false;
		void fetchPlayerStatsBootstrap(playerName).then((boot) => {
			if (cancelled || !boot?.playerData) return;
			let gains = shownGains.get(playerName);
			if (!gains) {
				const now = snapshotOf(boot.playerData);
				const key = `stats:${playerName}`;
				gains = statGains(readSeen<StatSnapshot>(key), now);
				shownGains.set(playerName, gains);
				writeSeen(key, now);
			}
			setResult({ player: playerName, gains });
		});
		return () => {
			cancelled = true;
		};
	}, [released, playerName]);

	if (!released || !result || result.player !== playerName || result.gains.length === 0) return null;
	const labels = new Map<string, string>(TRACKED);
	return (
		<Reveal playKey={`since:${playerName}`} className='mo-since mx-auto mt-4 w-full max-w-lg rounded-xl bg-gradient-to-b from-white/[0.22] to-white/[0.05] p-3 text-left' data-testid='since-last-visit'>
			<h3 className='section-title text-sm font-semibold text-dorkinians-yellow'>Since your last visit</h3>
			<div className='mt-2 grid grid-cols-3 gap-2'>
				{result.gains.slice(0, 6).map((g, i) => (
					<div key={g.key} className='relative rounded-lg bg-black/20 px-2 py-2'>
						<p className='text-[11px] text-white/75'>{labels.get(g.key)}</p>
						<p className='text-lg font-bold leading-6 text-white'>
							<RollingNumber value={g.to.toLocaleString()} from={g.from.toLocaleString()} index={i * 2} />
						</p>
						<span className='mo-gain absolute right-1.5 top-1.5 rounded-full bg-dorkinians-yellow px-1.5 text-[11px] font-bold leading-4 text-black' style={{ animationDelay: `${650 + i * 110}ms` }}>
							+{g.gain.toLocaleString()}
						</span>
					</div>
				))}
			</div>
		</Reveal>
	);
}
