"use client";

import type { CSSProperties } from "react";
import RollingNumber from "@/components/motion/RollingNumber";

/** The number in a streak tile: it counts up, burns while the streak is live, and is stamped when it is a personal best. */
export default function StreakCircle({ current, best }: { current: number; best: boolean }) {
	const live = current >= 2;
	return (
		<div className='relative flex h-14 w-14 items-center justify-center'>
			{live ? (
				<svg viewBox='0 0 60 74' className='mo-fire absolute -top-3 left-1/2 h-[68px] w-14 -translate-x-1/2' aria-hidden='true' style={{ "--heat": Math.min(1.25, 0.8 + current * 0.05) } as CSSProperties}>
					<path d='M30 2C34 16 52 24 52 46A22 24 0 0 1 8 46C8 34 16 30 17 18 23 22 25 26 25 30 30 22 32 12 30 2Z' fill='#e2571c' />
					<path d='M31 20C33 30 45 36 45 49A15 17 0 0 1 15 49C15 41 20 38 21 31 26 34 27 37 27 40 31 35 32 28 31 20Z' fill='#f7a81b' />
				</svg>
			) : null}
			<div className={`relative flex h-11 w-11 items-center justify-center rounded-full text-base font-bold ${current > 0 ? "bg-dorkinians-yellow text-black" : "bg-white/15 text-white/80"}`}>
				<RollingNumber value={current} />
			</div>
			{best && live ? (
				<span className='mo-pb absolute -right-3 -top-1 rotate-12 rounded border-2 border-dorkinians-yellow bg-black/85 px-1 text-[9px] font-extrabold leading-4 text-dorkinians-yellow'>BEST</span>
			) : null}
		</div>
	);
}
