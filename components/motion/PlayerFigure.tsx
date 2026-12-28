"use client";

import { useId } from "react";
import { CREST_FEATHERS, CREST_TEXT } from "@/lib/motion/crestPaths";

const HAIR = [
	"M31 38C28 18 40 11 52 12C66 12 72 22 69 38C67 28 60 25 50 25C40 25 33 28 31 38Z",
	"M31 40C27 22 36 10 50 10C64 10 73 22 69 40C69 30 64 27 58 29C48 30 38 25 31 40Z",
	"M32 33C31 20 40 13 50 13C60 13 69 20 68 33C62 23 38 23 32 33Z",
];

function hairOf(name: string): string {
	let n = 7;
	for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0;
	return HAIR[n % HAIR.length];
}

/** A player under the floodlights in the club shirt: the picture for anyone without a photo. Fills its box. */
export default function PlayerFigure({ name, crest = false }: { name: string | null | undefined; crest?: boolean }) {
	const id = useId();
	return (
		<svg viewBox='0 0 100 100' className='block h-full w-full' aria-hidden='true'>
			<defs>
				<radialGradient id={id} cx='.5' cy='.42' r='.65'>
					<stop stopColor='#3fbd68' />
					<stop offset='1' stopColor='#0b2c16' />
				</radialGradient>
			</defs>
			<rect width='100' height='100' fill={`url(#${id})`} />
			<path d='M8 0L38 100H-20ZM92 0L62 100H120Z' fill='#fff' opacity='.1' />
			<path d='M7 104C8 80 22 74 38 71H62C78 74 92 80 93 104Z' fill='#f9ed32' />
			<path d='M38 71C42 80 58 80 62 71L66 72C60 86 40 86 34 72Z' fill='#1c8841' />
			<path d='M41 58H59V72C55 79 45 79 41 72Z' fill='#071a0d' />
			<path d='M50 16C64 16 69 26 68 39C67 53 59 64 50 64C41 64 33 53 32 39C31 26 36 16 50 16Z' fill='#0a2313' />
			<path d={hairOf(name ?? "")} fill='#030b06' />
			<path d='M68 39C67 53 59 64 50 64' fill='none' stroke='#f9ed32' strokeWidth='1.4' opacity='.8' />
			{crest ? (
				<svg x='64' y='82' width='14' height='14' viewBox='0 0 1024 1024' fill='#156b32'>
					<circle cx='512' cy='512' r='492' fill='none' stroke='#156b32' strokeWidth='30' />
					<path fillRule='evenodd' d={CREST_TEXT} />
					{CREST_FEATHERS.map((d, i) => (
						<path key={i} d={d} />
					))}
				</svg>
			) : null}
		</svg>
	);
}
