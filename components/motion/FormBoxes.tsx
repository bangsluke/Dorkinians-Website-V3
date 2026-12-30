"use client";

import { pensText } from "@/lib/utils/shootout";
import type { HTMLAttributes, ReactNode } from "react";
import { motion } from "framer-motion";
import Reveal from "@/components/motion/Reveal";
import { useMotionOn } from "@/lib/motion/preference";

export type FormBox = { result: string; opposition: string; homeOrAway: string; compType: string; status?: string | null; goalsScored: number; goalsConceded: number; colour: string } | null;

/** The last ten results. Opened, each box slides down and widens to say who it was against, newest at the top. */
export default function FormBoxes({ boxes, open: wanted, playKey, boxProps }: { boxes: FormBox[]; open: boolean; playKey: string; boxProps: (index: number) => HTMLAttributes<HTMLDivElement> & { ref: (el: HTMLDivElement | null) => void } }) {
	const motionOn = useMotionOn();
	// With no results yet there is nothing to open out.
	const open = wanted && boxes.some(Boolean);
	const games = boxes.map((game, index) => ({ game, index }));
	const box = ({ game, index }: (typeof games)[number]): ReactNode => (
		<motion.div
			key={index}
			layout={motionOn}
			transition={{ type: "spring", stiffness: 330, damping: 27, delay: motionOn ? (open ? boxes.length - 1 - index : index) * 0.025 : 0 }}
			style={{ borderRadius: 5 }}
			className={`${game?.colour ?? "bg-gray-700"} ${open ? "mo-form-row" : "aspect-square min-w-0 flex-1"}`}>
			<div {...boxProps(index)} className={`mo-form-box flex cursor-help items-center justify-center text-sm font-bold md:text-base ${open ? "h-9 w-9 shrink-0" : "h-full w-full"}`} style={{ ["--i" as string]: index }}>
				{game ? <motion.span layout={motionOn ? "position" : false}>{game.result}</motion.span> : null}
			</div>
			{open && game ? (
				<motion.div className='mo-form-more' initial={motionOn ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
					<span className='truncate font-semibold'>{game.opposition || "Unknown"}</span>
					<span className='ml-auto whitespace-nowrap text-xs opacity-85'>{[pensText({ result: game.result, ours: game.goalsScored, theirs: game.goalsConceded, status: game.status }), game.homeOrAway, game.compType].filter(Boolean).join(", ")}</span>
					<b className='whitespace-nowrap text-base tabular-nums'>
						{game.goalsScored}-{game.goalsConceded}
					</b>
				</motion.div>
			) : null}
		</motion.div>
	);
	return (
		<Reveal playKey={playKey} className={`mo-form-boxes w-full ${open ? "mo-form-open" : "flex gap-1"}`}>
			{games.filter((g) => !open || g.game).map(box)}
		</Reveal>
	);
}
