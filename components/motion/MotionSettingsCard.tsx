"use client";

import BallSwitch from "@/components/motion/BallSwitch";
import { setMotionLevel, useMatchday, useMotionLevel, usePrefersReducedMotion } from "@/lib/motion/preference";

export default function MotionSettingsCard() {
	const released = useMatchday();
	const level = useMotionLevel();
	const reduced = usePrefersReducedMotion();
	if (!released) return null;
	return (
		<div className='flex items-center justify-between gap-4 rounded-lg bg-white/10 p-4' data-testid='settings-animations'>
			<div>
				<h3 className='text-lg font-semibold text-white'>Animations</h3>
				<p className='text-sm text-gray-300'>
					{reduced && level === "full"
						? "Your device asks for less movement, so animations are off."
						: "Turn off for a calmer site. Every number and chart stays the same."}
				</p>
			</div>
			<BallSwitch
				checked={level === "full"}
				onChange={(on) => setMotionLevel(on ? "full" : "calm")}
				label='Animations'
				testId='settings-animations-switch'
			/>
		</div>
	);
}
