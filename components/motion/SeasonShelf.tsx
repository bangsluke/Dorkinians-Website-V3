"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Face } from "@/components/motion/scenes/shared";
import { useMotionOn } from "@/lib/motion/preference";
import { shortSeason } from "@/lib/motion/seasonPeek";

const SPINES = [
	["#1c8841", "#fff"],
	["#f9ed32", "#0f0f0f"],
	["#0f3d20", "#fff"],
	["#e9efe9", "#0f0f0f"],
];

/** Past Wrapped seasons, like programmes on a shelf. Pull one out and its cover turns round, ready to open. */
export default function SeasonShelf({ seasons, name, hrefFor }: { seasons: string[]; name: string; hrefFor: (season: string) => string }) {
	const [picked, setPicked] = useState<string | null>(null);
	const motionOn = useMotionOn();
	return (
		<div className='mo-seasons' data-testid='player-profile-past-seasons-shelf'>
			<AnimatePresence mode='wait' initial={false}>
				{picked ? (
					<motion.div
						key={picked}
						style={{ transformPerspective: 900 }}
						initial={motionOn ? { rotateY: -95, height: 0, y: 60 } : false}
						animate={{ rotateY: 0, height: "auto", y: 0 }}
						exit={motionOn ? { rotateY: 80, opacity: 0 } : undefined}
						transition={motionOn ? { duration: 0.42, ease: [0.25, 0.9, 0.3, 1.05] } : { duration: 0 }}>
						<Link href={hrefFor(picked)} prefetch={false} className='mo-cover'>
							<b className='sc-big text-3xl leading-none'>Wrapped</b>
							<span className='font-bold'>{picked}</span>
							<Face name={name} size={84} ring='#0f0f0f' />
							<span className='rounded-lg bg-[#0f0f0f] px-5 py-2.5 text-sm font-bold text-white'>Open it</span>
						</Link>
					</motion.div>
				) : null}
			</AnimatePresence>
			<div className='mo-seasons-shelf'>
				{seasons.map((s, i) => (
					<button key={s} type='button' className='mo-spine' style={{ background: SPINES[i % SPINES.length][0], color: SPINES[i % SPINES.length][1] }} aria-pressed={picked === s} aria-label={`Season ${s}`} onClick={() => setPicked(picked === s ? null : s)}>
						{shortSeason(s)}
					</button>
				))}
			</div>
		</div>
	);
}
