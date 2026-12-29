"use client";

import { RESULT_COLOURS } from "@/lib/motion/resultColours";
import { motion } from "framer-motion";
import { useRevealState } from "@/components/motion/Reveal";
import { useMotionOn } from "@/lib/motion/preference";

const ARC = "M 10 70 A 60 60 0 0 1 130 70";

/** Two arcs sweep up and the needle swings past, then settles on the home win rate. */
export default function HomeAwayDial({ home, away }: { home: number; away: number }) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const waiting = motionOn && (state === "armed" || state === "idle");
	const still = { duration: 0 };
	const arc = (value: number, colour: string, delay: number) =>
		value > 0 ? (
			<motion.path
				d={ARC}
				fill='none'
				stroke={colour}
				strokeWidth='8'
				strokeLinecap='round'
				opacity='.85'
				initial={motionOn && state !== "done" ? { pathLength: 0 } : false}
				animate={{ pathLength: waiting ? 0 : Math.min(1, value / 100) }}
				transition={motionOn ? { type: "spring", stiffness: 60, damping: 13, delay } : still}
			/>
		) : null;
	return (
		<svg width='100%' height='80' viewBox='0 0 140 80' className='mb-2' preserveAspectRatio='xMidYMid meet' aria-hidden='true'>
			<path d={ARC} fill='none' stroke='rgba(255,255,255,.1)' strokeWidth='8' strokeLinecap='round' />
			{arc(home, RESULT_COLOURS.W, 0)}
			{arc(away, "#f9ed32", 0.12)}
			<g transform='translate(70 70)'>
				<motion.g
					initial={motionOn && state !== "done" ? { rotate: 0 } : false}
					animate={{ rotate: waiting ? 0 : (Math.min(100, home) / 100) * 180 }}
					transition={motionOn ? { type: "spring", stiffness: 70, damping: 7, delay: 0.15 } : still}
					style={{ originX: "0px", originY: "0px", transformBox: "view-box" }}>
					<line x1='0' y1='0' x2='-55' y2='0' stroke='#fff' strokeWidth='3' strokeLinecap='round' />
				</motion.g>
				<circle r='4' fill='#fff' />
			</g>
		</svg>
	);
}
