"use client";

import { useEffect, useRef } from "react";
import StatMark from "@/components/motion/StatMark";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import { fireConfetti } from "@/lib/motion/particles";
import { readSeen, writeSeen } from "@/lib/motion/seen";

type Entry = { playerName: string; milestone: number; statType: string; currentValue: number };

const idOf = (e: Entry): string => `${e.playerName}|${e.statType}|${e.milestone}`;

/** Confetti for milestones this device has not seen reached before. The first look only takes note of them. */
function NewlyReached({ entries }: { entries: Entry[] }) {
	const mark = useRef<HTMLSpanElement>(null);
	const state = useRevealState();
	useEffect(() => {
		if (state === "idle" || state === "armed") return;
		const seen = readSeen<string[]>("milestones");
		const fresh = seen ? entries.filter((e) => !seen.includes(idOf(e))) : [];
		writeSeen("milestones", [...new Set([...(seen ?? []), ...entries.map(idOf)])].slice(-400));
		if (fresh.length === 0) return;
		const row = mark.current?.parentElement?.querySelector<HTMLElement>(`[data-milestone="${CSS.escape(idOf(fresh[0]))}"]`);
		const t = setTimeout(() => fireConfetti(row ?? mark.current, { count: 110 }), 1000);
		return () => clearTimeout(t);
	}, [entries, state]);
	return <span ref={mark} />;
}

/** Each milestone is a run at goal, carried by a ball, a boot or a trophy to match. One that has been reached goes past its flag. */
export default function MilestoneRoads({ entries, reached = false }: { entries: Entry[]; reached?: boolean }) {
	return (
		<Reveal playKey={`milestones:${reached}:${entries.map(idOf).join()}`} className='space-y-3'>
			{reached ? <NewlyReached entries={entries} /> : null}
			{entries.map((e, i) => {
				// A reached target stands part way along, so the bar and the badge are seen to have gone past it.
				const whole = reached ? Math.max(e.milestone * 1.12, e.currentValue * 1.03) : e.milestone;
				const post = (e.milestone / whole) * 100;
				const done = Math.max(8, Math.min(reached ? 100 : 98, (e.currentValue / whole) * 100));
				const left = Math.max(0, e.milestone - e.currentValue);
				return (
					<div key={idOf(e)} data-milestone={idOf(e)} className='rounded-lg bg-gradient-to-b from-white/[0.2] to-white/[0.05] px-3 pb-3.5 pt-2 text-white' style={{ ["--i" as string]: i }}>
						<div className='mb-2 flex items-baseline justify-between gap-2 text-sm md:text-base'>
							<span className='min-w-0 truncate font-semibold'>{e.playerName}</span>
							<span className='shrink-0 font-bold'>
								{e.milestone} {e.statType}
							</span>
						</div>
						<div className='mo-road' aria-hidden='true'>
							<div className='mo-road-fill' style={{ width: reached ? `calc(${done}% + 12px)` : `${done}%` }} />
							{reached ? <div className='mo-road-post' style={{ left: `${post}%` }} /> : <div className='mo-road-goal' />}
							<div className='mo-road-mark' data-ball={e.statType === "Goals"} style={{ left: reached ? `calc(${done}% + 27px)` : `${done}%` }}>
								<StatMark stat={e.statType} size={e.statType === "Goals" ? 24 : 16} />
							</div>
						</div>
						<p className='mt-1.5 text-xs text-white/85 md:text-sm'>
							{e.currentValue} {e.statType}
							{reached ? (e.currentValue > e.milestone ? ` - ${e.currentValue - e.milestone} past it` : " - just reached") : ` - ${left} to go`}
						</p>
					</div>
				);
			})}
		</Reveal>
	);
}
