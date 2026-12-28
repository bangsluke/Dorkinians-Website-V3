"use client";

import { useRef } from "react";
import { motion } from "framer-motion";
import { useRevealState } from "@/components/motion/Reveal";
import { fireSparks } from "@/lib/motion/particles";
import { useMotionOn } from "@/lib/motion/preference";
import { shoves } from "@/lib/motion/push";

type PushBarProps = {
	/** Ground held by the first player, 0 to 1. */
	share: number;
	first: string;
	second: string;
	winner: "first" | "second" | "level";
};

const pct = (n: number): string => `${(n * 100).toFixed(1)}%`;

/** Two players lean on the same line. It goes one way, then the other, and settles with whoever is better. */
export default function PushBar({ share, first, second, winner }: PushBarProps) {
	const line = useRef<HTMLElement>(null);
	const motionOn = useMotionOn();
	const state = useRevealState();
	const waiting = motionOn && (state === "armed" || state === "idle");
	const pushing = motionOn && state === "play";
	const to = pushing ? shoves(share) : waiting ? [0.5] : [share];
	const transition = pushing ? { duration: 1.25, times: [0, 0.3, 0.68, 1], ease: "easeInOut" as const, delay: 0.1 } : { duration: motionOn ? 0.3 : 0 };
	const settled = !waiting && !pushing;
	return (
		<div className='mo-push' data-winner={winner} data-settled={settled || undefined}>
			<motion.div
				className='mo-push-first'
				initial={false}
				animate={{ width: to.map(pct) }}
				transition={transition}
				onAnimationComplete={() => {
					if (pushing && winner !== "level") fireSparks(line.current, { count: 22, speed: 340 });
				}}>
				<i ref={line} className='mo-push-line' />
			</motion.div>
			<b>{first}</b>
			<b>{second}</b>
			{winner === "level" ? <span className='mo-push-level'>Level</span> : null}
		</div>
	);
}
