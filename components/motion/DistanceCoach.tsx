"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { useMotionOn } from "@/lib/motion/preference";

/** The team bus, facing right, about 60 by 26, drawn around 0,0. */
export function CoachShape() {
	return (
		<>
			<rect x='-30' y='-14' width='60' height='22' rx='4' fill='#1c8841' stroke='#0f0f0f' strokeWidth='1.5' />
			<rect x='-30' y='-1' width='60' height='4' fill='#f9ed32' />
			<path d='M-26-11H-16V-3H-26ZM-13-11H-3V-3H-13ZM0-11H10V-3H0ZM14-11H26Q28-11 28-8V-3H14Z' fill='#cfe9f7' />
			<circle cx='-17' cy='9' r='5' fill='#111' stroke='#ddd' strokeWidth='1.5' />
			<circle cx='17' cy='9' r='5' fill='#111' stroke='#ddd' strokeWidth='1.5' />
		</>
	);
}

type DistanceCoachProps = {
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
			<g className={moving ? "mo-coach mo-coach-driving" : "mo-coach"} style={{ offsetPath: `path("${d}")`, offsetRotate: "0deg", offsetDistance: waiting ? "0%" : "100%" }}>
				<g transform={upwards ? "scale(.3)" : "scale(.34)"}>
					<CoachShape />
				</g>
			</g>
		</svg>
	);
}

/** The team bus drives up the map while the miles tick over. */
export default function DistanceCoach({ distance, awayGames, mapImage, mapAlt, comparisonText, upwards, playKey }: DistanceCoachProps) {
	return (
		<Reveal playKey={playKey} className='mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3' data-testid='distance-coach'>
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
