"use client";

import { motion } from "framer-motion";
import Ball from "@/components/motion/Ball";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { useMotionOn } from "@/lib/motion/preference";

type GoalsTugProps = { scored: number; conceded: number; perGameFor: string; perGameAgainst: string; playKey: string };

function Tug({ scored, conceded, perGameFor, perGameAgainst }: Omit<GoalsTugProps, "playKey">) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const share = scored + conceded > 0 ? (scored / (scored + conceded)) * 100 : 50;
	const waiting = motionOn && (state === "armed" || state === "idle");
	const playing = motionOn && state === "play";
	const path = playing ? [50, Math.min(88, share + 16), Math.max(12, share - 11), Math.min(92, share + 5), share] : [waiting ? 50 : share];
	const across = path.map((p) => `${p}%`);
	const transition = playing ? { duration: 2, times: [0, 0.3, 0.6, 0.82, 1], ease: "easeInOut" as const } : { duration: 0 };
	const difference = scored - conceded;
	return (
		<div className='text-white'>
			<div className='flex items-end justify-between'>
				<div>
					<p className='text-2xl font-bold leading-8 text-dorkinians-green-text md:text-3xl'>
						<RollingNumber value={scored.toLocaleString("en-GB")} />
					</p>
					<p className='text-xs text-white/80'>scored</p>
					<p className='text-xs text-white/80'>{perGameFor} per game</p>
				</div>
				<p className='pb-1 text-center text-sm font-semibold'>
					<span className='block text-lg font-bold leading-6'>{difference > 0 ? `+${difference.toLocaleString("en-GB")}` : difference.toLocaleString("en-GB")}</span>
					<span className='whitespace-nowrap text-xs font-normal text-white/80'>goal difference</span>
				</p>
				<div className='text-right'>
					<p className='text-2xl font-bold leading-8 text-red-400 md:text-3xl'>
						<RollingNumber value={conceded.toLocaleString("en-GB")} />
					</p>
					<p className='text-xs text-white/80'>conceded</p>
					<p className='text-xs text-white/80'>{perGameAgainst} per game</p>
				</div>
			</div>
			<div className='relative my-4 h-6'>
				<div className='absolute inset-0 overflow-hidden rounded-full bg-[#b3322c]'>
					<motion.div className='h-full bg-[#1fa04b]' initial={false} animate={{ width: across }} transition={transition} />
				</div>
				<motion.div className='mo-tug-ball absolute top-1/2 -ml-[17px] -mt-[17px]' initial={false} animate={{ left: across, rotate: playing ? path.map((p) => p * 14) : 0 }} transition={transition}>
					<Ball size={34} />
				</motion.div>
			</div>
		</div>
	);
}

/** Goals for push from the left, goals against from the right, until the ball settles on the balance. */
export default function GoalsTug({ playKey, ...rest }: GoalsTugProps) {
	return (
		<Reveal playKey={playKey} data-testid='goals-tug'>
			<Tug {...rest} />
		</Reveal>
	);
}
