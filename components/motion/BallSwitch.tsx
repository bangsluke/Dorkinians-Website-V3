"use client";

import { motion } from "framer-motion";
import Ball from "@/components/motion/Ball";
import { useMotionOn } from "@/lib/motion/preference";

type BallSwitchProps = { checked: boolean; onChange: (next: boolean) => void; label: string; testId?: string };

/** An on/off switch whose knob is a ball, kicked from one side to the other. */
export default function BallSwitch({ checked, onChange, label, testId }: BallSwitchProps) {
	const motionOn = useMotionOn();
	return (
		<button
			type='button'
			role='switch'
			aria-checked={checked}
			aria-label={label}
			data-testid={testId}
			onClick={() => onChange(!checked)}
			className={`relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow ${
				checked ? "bg-dorkinians-green border-white/70" : "bg-white/15 border-white/35"
			}`}>
			<motion.span
				className='absolute left-0.5 top-0.5 block'
				initial={false}
				animate={{ x: checked ? 24 : 0, rotate: checked ? 360 : 0 }}
				transition={motionOn ? { type: "spring", stiffness: 420, damping: 19 } : { duration: 0 }}>
				<Ball size={24} />
			</motion.span>
		</button>
	);
}
