"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { useMotionOn } from "@/lib/motion/preference";

/** A car in club colours, facing right, about 56 by 28, drawn around 0,0. */
export function CarShape() {
	return (
		<>
			<path d='M-28 7V-1Q-28-6-23-7L-19-7-13-16Q-12-18-9-18H5Q8-18 10-16L17-7 25-5Q29-4 29 0V7Q29 9 27 9H-26Q-28 9-28 7Z' fill='#1c8841' stroke='#0f0f0f' strokeWidth='1.5' strokeLinejoin='round' />
			<path d='M-28 1H29V4H-28Z' fill='#f9ed32' />
			<path d='M-15-7-10-14.5Q-9.5-15-8.5-15H-3V-7ZM0-15H5Q6.500-15 7.500-14L13-7H0Z' fill='#cfe9f7' />
			<path d='M25-3.500H28.500V0H25Z' fill='#fff3a6' />
			<path d='M-28-3H-25.500V0H-28Z' fill='#e24b3b' />
			<circle cx='-16' cy='9' r='5.500' fill='#111' stroke='#ddd' strokeWidth='1.800' />
			<circle cx='17' cy='9' r='5.500' fill='#111' stroke='#ddd' strokeWidth='1.800' />
		</>
	);
}

type DistanceDriveProps = {
	distance: number;
	awayGames: number;
	mapImage: string;
	mapAlt: string;
	comparisonText: string;
	/** Up the country for a UK distance, across the page for longer ones. */
	upwards: boolean;
	playKey: string;
};

// In a 100 x 100 box over the map picture. The UK route leaves Dorking and heads for the north of Scotland.
const UP = "M66 86C58 78 62 70 56 62S52 50 50 42 44 32 42 24 40 16 42 9";
const ACROSS = "M12 60C24 42 34 44 46 50S66 64 76 50 84 36 92 38";

function Route({ upwards }: { upwards: boolean }) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const d = upwards ? UP : ACROSS;
	const moving = motionOn && state === "play";
	const waiting = motionOn && (state === "armed" || state === "idle");
	return (
		<svg viewBox='0 0 100 100' className='absolute inset-0 h-full w-full' aria-hidden='true'>
			<path d={d} fill='none' stroke='rgba(15,15,15,.55)' strokeWidth='3.4' strokeLinecap='round' />
			<motion.path
				d={d}
				fill='none'
				stroke='#f9ed32'
				strokeWidth='1.8'
				strokeLinecap='round'
				initial={motionOn && state !== "done" ? { pathLength: 0 } : false}
				animate={{ pathLength: waiting ? 0 : 1 }}
				transition={motionOn ? { duration: 2.2, ease: [0.45, 0, 0.3, 1] } : { duration: 0 }}
			/>
			<g className={moving ? "mo-car mo-car-driving" : "mo-car"} style={{ offsetPath: `path("${d}")`, offsetRotate: "0deg", offsetDistance: waiting ? "0%" : "100%" }}>
				<g transform={upwards ? "scale(.3)" : "scale(.34)"}>
					<CarShape />
				</g>
			</g>
		</svg>
	);
}

/** The car drives up the map while the miles tick over. */
export default function DistanceDrive({ distance, awayGames, mapImage, mapAlt, comparisonText, upwards, playKey }: DistanceDriveProps) {
	return (
		<Reveal playKey={playKey} className='mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3' data-testid='distance-drive'>
			<div className='relative mx-auto aspect-square w-full max-w-[210px]'>
				<Image src={mapImage} alt={mapAlt} fill className='object-contain opacity-60 brightness-0 invert' loading='lazy' />
				<Route upwards={upwards} />
			</div>
			<div className='text-white'>
				<p className='text-2xl font-bold leading-8 md:text-3xl md:leading-9'>
					<RollingNumber value={distance.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} />
				</p>
				<p className='text-sm text-white/80'>miles travelled</p>
				<p className='mt-3 text-xl font-bold leading-7'>
					<RollingNumber value={awayGames.toLocaleString("en-GB")} index={6} />
				</p>
				<p className='text-sm text-white/80'>away games</p>
				<p className='mt-3 text-xs text-white/90 md:text-sm'>{comparisonText}</p>
			</div>
		</Reveal>
	);
}
