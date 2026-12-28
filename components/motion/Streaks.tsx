"use client";

import type { CSSProperties } from "react";
import RollingNumber from "@/components/motion/RollingNumber";

/** A streak as a flame with the number inside it: it burns while the streak is live, is grey when there is none, and is stamped when it is a personal best. */
export default function StreakFlame({ current, best }: { current: number; best: boolean }) {
	const lit = current > 0;
	return (
		<div className='relative h-[68px] w-14'>
			<svg viewBox='0 0 60 74' className={`absolute inset-0 h-full w-full ${lit ? "mo-fire" : ""}`} aria-hidden='true' style={{ "--heat": Math.min(1.12, 0.94 + current * 0.02) } as CSSProperties}>
				<path d='M30 2C34 16 54 25 54 47A24 25 0 0 1 6 47C6 34 15 30 16 18 23 22 25 26 25 30 30 22 32 12 30 2Z' fill={lit ? "#e2571c" : "rgba(255,255,255,.16)"} />
				{lit ? <path d='M31 18C33 28 48 35 48 50A18 19 0 0 1 12 50C12 41 18 37 19 29 25 33 27 36 27 40 31 35 32 27 31 18Z' fill='#f9ed32' /> : null}
			</svg>
			<span className={`absolute inset-x-0 bottom-[11px] text-center font-extrabold leading-6 ${current > 99 ? "text-sm" : "text-xl"} ${lit ? "text-black" : "text-white/80"}`}>
				<RollingNumber value={current} />
			</span>
			{best && current >= 2 ? (
				<span className='mo-pb absolute -right-3 top-1 rotate-12 rounded border-2 border-dorkinians-yellow bg-black/85 px-1 text-[9px] font-extrabold leading-4 text-dorkinians-yellow'>BEST</span>
			) : null}
		</div>
	);
}
