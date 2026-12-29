"use client";

import type { ReactNode } from "react";
import Reveal from "@/components/motion/Reveal";
import { ordinal, step } from "@/components/motion/scenes/shared";

export type FinalRow = { position: number; team: string; points: number };

/** Before a season's first table: where last season finished, dealt out from the top, with the finishing place stamped on our row. */
export default function LastFinish({ rows, us, last, playKey }: { rows: FinalRow[]; us: number; last: string; playKey: string }) {
	const place = rows[us]?.position;
	return (
		<Reveal playKey={`last-finish:${playKey}`} length={rows.length * 70 + 1500} className='mo-last' data-testid='last-finish' style={step(0, { "--rows": rows.length })}>
			<p className='mo-last-head'>
				<span>{last} final table</span>
				<span>Points</span>
			</p>
			<ol>
				{rows.map((r, i) => (
					<li key={`${r.position}:${r.team}`} data-us={i === us || undefined} style={step(i)}>
						<span className='w-6'>{r.position}</span>
						<span className='min-w-0 flex-1 truncate'>{r.team}</span>
						{i === us && place ? <em className='mo-last-stamp'>{ordinal(place)}</em> : null}
						<b>{r.points}</b>
					</li>
				))}
			</ol>
		</Reveal>
	);
}

/** Says there is no table yet, above and below last season's. */
export function NoTableYet({ season, children }: { season: string; children: ReactNode }) {
	return (
		<div data-testid='no-table-yet'>
			<h3 className='text-center text-lg font-bold text-white'>No table yet for {season}</h3>
			<p className='mb-5 mt-1 text-center text-sm text-white/85'>This is where last season finished.</p>
			{children}
			<p className='mt-6 text-center text-sm text-white/85'>The new table appears here after the first round of games.</p>
		</div>
	);
}
