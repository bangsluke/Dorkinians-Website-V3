"use client";

import { useRef } from "react";
import { useMatchday } from "@/lib/motion/preference";
import { fireSparks } from "@/lib/motion/particles";

/** The two players rush in from either side and meet in the middle. Plays each time a second player is chosen. */
export default function TaleOfTheTape({ first, second }: { first: string; second: string }) {
	const matchday = useMatchday();
	const vs = useRef<HTMLSpanElement>(null);
	if (!matchday) return null;
	return (
		<div key={`${first}|${second}`} className='relative mb-4 grid grid-cols-2 overflow-hidden rounded-xl text-center font-bold' data-testid='tale-of-the-tape'>
			<div className='mo-tape-left flex min-h-16 items-center justify-center bg-dorkinians-green py-3 pl-3 pr-8 leading-tight text-white'>{first}</div>
			<div className='mo-tape-right flex min-h-16 items-center justify-center bg-dorkinians-yellow py-3 pl-8 pr-3 leading-tight text-black'>{second}</div>
			<span
				ref={vs}
				onAnimationStart={() => fireSparks(vs.current, { count: 60, speed: 720 })}
				className='mo-tape-vs absolute left-1/2 top-1/2 -ml-5 -mt-5 grid h-10 w-10 place-items-center rounded-full border-2 border-white bg-black text-sm text-white'>
				VS
			</span>
		</div>
	);
}
