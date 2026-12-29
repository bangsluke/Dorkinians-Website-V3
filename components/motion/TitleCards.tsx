"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import { useMotionOn } from "@/lib/motion/preference";

export type CardScene = "time" | "space" | "cards";
export type TitleCard = { label: string; value: string; detail: string; scene?: CardScene };
const CARD_MS = 1900;

const Clock = () => (
	<>
		<circle r='24' />
		<path d='M0-24v5M24 0h-5M0 24v-5M-24 0h5' />
		<path className='mo-bg-hand' d='M0 0V-16' />
		<path className='mo-bg-hand mo-bg-slow' d='M0 0V-10' />
	</>
);
const Stopwatch = () => (
	<>
		<circle r='21' />
		<path d='M0-21v-7M-6-28H6M15-15l5-5' />
		<path className='mo-bg-hand' d='M0 0V-14' />
	</>
);
const Hourglass = () => <path d='M-13-22H13M-13 22H13M-10-22C-10-8-2-6-2 0S-10 8-10 22M10-22C10-8 2-6 2 0S10 8 10 22M-5 16Q0 9 5 16' />;
const Calendar = () => <path d='M-20-16H20V19H-20ZM-20-6H20M-10-21v9M10-21v9M-11 3h4M-2 3h4M7 3h4M-11 11h4M-2 11h4' />;
const Rocket = () => (
	<>
		<path d='M0-30C11-20 13-6 10 12H-10C-13-6-11-20 0-30ZM-10 2-19 14-17 22-10 14M10 2 19 14 17 22 10 14' />
		<circle cy='-9' r='5' />
		<path className='mo-bg-flame' d='M-6 16Q-5 27 0 34 5 27 6 16' />
	</>
);
const Moon = () => (
	<>
		<circle r='30' />
		<circle cx='-10' cy='-9' r='6' />
		<circle cx='11' cy='3' r='8' />
		<circle cx='-7' cy='14' r='4' />
		<circle cx='9' cy='-17' r='3' />
	</>
);
const Star = () => <path d='M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z' />;
const Planet = () => (
	<>
		<circle r='15' />
		<path d='M-14-6C-34 6-28 14 0 5S32-14 14-7' />
	</>
);
const Booking = () => <path d='M-13-19H10Q13-19 13-16V16Q13 19 10 19H-10Q-13 19-13 16Z' />;
const Coin = () => (
	<>
		<circle r='18' />
		<circle r='14' />
		<path d='M6-6Q4-10 0-9T-3-3V4Q-3 7-6 8H6M-6 0H3' />
	</>
);
const Whistle = () => (
	<>
		<circle cx='-6' cy='4' r='13' />
		<circle cx='-6' cy='4' r='4' />
		<path d='M-6-9H22V1H7M8-9v-5' />
	</>
);

/** Where each sketch sits, in per cent of the panel, how many pixels wide it is and how far it is tilted. The middle is left clear for the number, whatever shape the panel is. */
const SCENES: Record<CardScene, [() => ReactNode, number, number, number, number][]> = {
	time: [
		[Clock, 16, 20, 92, -8],
		[Stopwatch, 84, 80, 96, 12],
		[Hourglass, 85, 20, 70, 10],
		[Calendar, 16, 80, 72, -10],
		[Clock, 50, 90, 40, 0],
		[Stopwatch, 50, 11, 44, -14],
	],
	space: [
		[Moon, 83, 21, 96, 0],
		[Rocket, 17, 76, 96, 38],
		[Planet, 17, 20, 78, -10],
		[Star, 40, 10, 22, 0],
		[Star, 58, 89, 26, 0],
		[Star, 90, 56, 18, 0],
		[Star, 60, 20, 14, 0],
		[Star, 38, 86, 14, 0],
		[Planet, 84, 81, 58, 20],
	],
	cards: [
		[Booking, 13, 20, 84, -16],
		[Booking, 23, 22, 84, 8],
		[Coin, 84, 20, 88, 10],
		[Whistle, 83, 79, 88, -14],
		[Coin, 17, 79, 78, -12],
		[Coin, 50, 89, 44, 6],
		[Booking, 52, 11, 42, 20],
	],
};

/** White line sketches of what the number is about. They draw themselves in, then drift. */
function Sketches({ scene }: { scene: CardScene }) {
	return (
		<span className='mo-bg' data-scene={scene} aria-hidden='true'>
			{SCENES[scene].map(([Shape, x, y, width, tilt], i) => (
				<svg key={i} viewBox='-36 -36 72 72' width={width} height={width} style={{ left: `${x}%`, top: `${y}%`, rotate: `${tilt}deg` }}>
					<g className='mo-bg-one' style={{ "--i": i } as CSSProperties}>
						<Shape />
					</g>
				</svg>
			))}
		</span>
	);
}

function Show({ cards, children }: { cards: TitleCard[]; children: ReactNode }) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const [index, setIndex] = useState(0);
	const [skipped, setSkipped] = useState(false);
	const showing = motionOn && !skipped && state === "play" && index < cards.length;
	useEffect(() => {
		if (!showing) return;
		const t = setTimeout(() => setIndex((i) => i + 1), CARD_MS);
		return () => clearTimeout(t);
	}, [showing, index]);
	const card = cards[index];
	return (
		<div className='relative'>
			{children}
			<AnimatePresence>
				{showing && card ? (
					<motion.button
						key='cards'
						type='button'
						data-no-press
						aria-label='Skip to all the numbers'
						onClick={() => setSkipped(true)}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.25 }}
						className='absolute -inset-1 z-10 flex items-center justify-center overflow-hidden rounded-lg bg-[radial-gradient(circle_at_50%_45%,#1f6b38,#12381f_60%,#0b2013)]'>
						{card.scene ? <Sketches key={`scene-${card.scene}`} scene={card.scene} /> : null}
						<AnimatePresence mode='popLayout'>
							<motion.span
								key={card.label}
								initial={{ x: "60%", opacity: 0 }}
								animate={{ x: 0, opacity: 1 }}
								exit={{ x: "-60%", opacity: 0 }}
								transition={{ type: "spring", stiffness: 260, damping: 24 }}
								className='relative block px-3 text-center [text-shadow:0_2px_10px_rgba(0,0,0,.6)]'>
								<span className='block text-sm font-semibold text-dorkinians-yellow'>{card.label}</span>
								<motion.span initial={{ scale: 1.7 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 16 }} className='block text-3xl font-extrabold leading-tight text-white md:text-4xl'>
									{card.value}
								</motion.span>
								<span className='block text-sm text-white/80'>{card.detail}</span>
							</motion.span>
						</AnimatePresence>
					</motion.button>
				) : null}
			</AnimatePresence>
		</div>
	);
}

/** Each number takes the whole panel for a moment, then they all settle into their tiles. Tap to skip. */
export default function TitleCards({ cards, playKey, children }: { cards: TitleCard[]; playKey: string; children: ReactNode }) {
	return (
		<Reveal playKey={playKey} length={cards.length * CARD_MS + 400}>
			<Show cards={cards}>{children}</Show>
		</Reveal>
	);
}
