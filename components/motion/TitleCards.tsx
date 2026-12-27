"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import { useMotionOn } from "@/lib/motion/preference";

export type TitleCard = { label: string; value: string; detail: string };
const CARD_MS = 1050;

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
						className='absolute -inset-1 z-10 flex items-center justify-center overflow-hidden rounded-lg bg-[#14311d]'>
						<AnimatePresence mode='popLayout'>
							<motion.span
								key={card.label}
								initial={{ x: "60%", opacity: 0 }}
								animate={{ x: 0, opacity: 1 }}
								exit={{ x: "-60%", opacity: 0 }}
								transition={{ type: "spring", stiffness: 260, damping: 24 }}
								className='block px-3 text-center'>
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
