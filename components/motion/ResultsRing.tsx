"use client";

import { useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { useMotionOn } from "@/lib/motion/preference";
import { useEncore } from "@/lib/motion/useEncore";
import { RING_INNER as INNER, RING_MID as MID, RING_OUTER as OUTER, slicePath } from "@/lib/motion/shapes";

export type RingSlice = { name: string; value: number; color: string };

function Ring({ data }: { data: RingSlice[] }) {
	const [picked, setPicked] = useState<number | null>(null);
	/** Reading itself out: which slice it has got to. */
	const [reading, setReading] = useState<number | null>(null);
	const ref = useRef<HTMLDivElement>(null);
	const maskId = useId();
	const motionOn = useMotionOn();
	const state = useRevealState();
	const total = data.reduce((n, d) => n + d.value, 0);
	const waiting = motionOn && (state === "armed" || state === "idle");
	const chosen = picked != null ? data[picked] : null;
	const read = picked == null && reading != null ? data[reading] : null;
	const lit = picked ?? reading;
	useEncore(ref, () => {
		if (picked != null || data.length < 2) return;
		const timers = data.map((_, i) => setTimeout(() => setReading(i), i * 1350));
		timers.push(setTimeout(() => setReading(null), data.length * 1350));
		return () => {
			timers.forEach(clearTimeout);
			setReading(null);
		};
	});
	const slices = data.map((d, index) => {
		const from = data.slice(0, index).reduce((n, x) => n + x.value, 0) / total;
		return { ...d, index, from, to: from + d.value / total };
	});
	const sweep = motionOn ? { duration: 1.1, ease: [0.45, 0, 0.2, 1] as const } : { duration: 0 };

	return (
		<div ref={ref} data-encore='ring' className='flex flex-col items-center'>
			<div className='relative'>
				<svg width='220' height='220' viewBox='-110 -110 220 220' role='img' aria-label={data.map((d) => `${d.name} ${d.value}`).join(", ")}>
					<mask id={maskId} maskUnits='userSpaceOnUse' x='-110' y='-110' width='220' height='220'>
						<motion.circle
							r={MID}
							fill='none'
							stroke='#fff'
							strokeWidth={OUTER - INNER + 30}
							transform='rotate(-90)'
							initial={motionOn && state !== "done" ? { pathLength: 0 } : false}
							animate={{ pathLength: waiting ? 0 : 1.01 }}
							transition={sweep}
						/>
					</mask>
					<g mask={`url(#${maskId})`}>
						{slices.map((s) => {
							const mid = ((s.from + s.to) / 2) * Math.PI * 2 - Math.PI / 2;
							const lifted = lit === s.index && data.length > 1;
							return (
								<motion.g
									key={s.name}
									className='cursor-pointer'
									onClick={() => setPicked(picked === s.index ? null : s.index)}
									animate={{ x: lifted ? Math.cos(mid) * 10 : 0, y: lifted ? Math.sin(mid) * 10 : 0, opacity: lit == null || lit === s.index ? 1 : 0.45 }}
									transition={motionOn ? { type: "spring", stiffness: 420, damping: 15 } : { duration: 0 }}>
									<path d={slicePath(s.from, s.to)} fill={s.color} />
									{s.to - s.from > 0.05 ? (
										<text x={Math.cos(mid) * MID} y={Math.sin(mid) * MID} fill='#fff' fontSize='14' fontWeight='bold' textAnchor='middle' dominantBaseline='central' style={{ pointerEvents: "none" }}>
											{s.value}
										</text>
									) : null}
								</motion.g>
							);
						})}
					</g>
				</svg>
				<div className='pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-white'>
					<span className='text-2xl font-bold leading-7 transition-colors' style={read ? { color: read.color } : undefined}>
						<RollingNumber value={chosen ? `${Math.round((chosen.value / total) * 100)}%` : (read?.value ?? total)} />
					</span>
					<span className='text-xs text-white/75'>{chosen ? chosen.name : read ? read.name.toLowerCase() : total === 1 ? "game" : "games"}</span>
				</div>
			</div>
			<div className='mb-3 flex flex-wrap justify-center gap-x-4 gap-y-1'>
				{slices.map((s) => (
					<button
						key={s.name}
						type='button'
						aria-pressed={picked === s.index}
						onClick={() => setPicked(picked === s.index ? null : s.index)}
						className='inline-flex items-center gap-1.5 rounded px-1 py-1 text-xs text-white md:text-sm'>
						<span className='h-2.5 w-2.5 rounded-sm' style={{ backgroundColor: s.color }} />
						{s.name}: {s.value}
					</button>
				))}
			</div>
		</div>
	);
}

/** Win, draw, loss as a ring that draws itself. Tap a slice to lift it. */
export default function ResultsRing({ data, playKey }: { data: RingSlice[]; playKey: string }) {
	return (
		<Reveal playKey={playKey} length={1600} data-testid='results-ring'>
			<Ring data={data} />
		</Reveal>
	);
}
