"use client";

import { useState } from "react";

/** A small tactical view of a match that plays when tapped (or hovered). Decoration for the fixture beside it. */
export default function VeoTile({ index, label }: { index: number; label: string }) {
	const [run, setRun] = useState(0);
	const flip = index % 2 === 1;
	return (
		<button type='button' aria-label={label} onClick={() => setRun((n) => n + 1)} onPointerEnter={(e) => e.pointerType === "mouse" && setRun((n) => n + 1)} className='mo-veo mr-1 block shrink-0 overflow-hidden rounded'>
			<svg key={run} viewBox='0 0 60 38' width='42' height='27' data-playing={run > 0 || undefined} style={{ transform: flip ? "scaleX(-1)" : undefined, ["--i" as string]: index }}>
				<rect width='60' height='38' fill='#17622f' />
				<path d='M30 0V38M0 10H9V28H0M60 10H51V28H60' stroke='rgba(255,255,255,.5)' fill='none' />
				<circle cx='30' cy='19' r='6' stroke='rgba(255,255,255,.5)' fill='none' />
				<g fill='#f9ed32'>
					<circle className='mo-veo-a' cx='16' cy='26' r='2.6' />
					<circle className='mo-veo-b' cx='30' cy='9' r='2.6' />
					<circle className='mo-veo-c' cx='42' cy='24' r='2.6' />
				</g>
				<g fill='#e04b3f'>
					<circle className='mo-veo-d' cx='36' cy='15' r='2.6' />
					<circle className='mo-veo-e' cx='49' cy='18' r='2.6' />
				</g>
				<circle className='mo-veo-ball' cx='18' cy='25' r='1.8' fill='#fff' />
				<path className='mo-veo-play' d='M25 12 37 19 25 26Z' fill='#fff' fillOpacity='.92' />
			</svg>
		</button>
	);
}
