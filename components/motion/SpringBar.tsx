"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRevealState } from "@/components/motion/Reveal";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";

/** Last drawn height of each bar, so a change of stat morphs the same bars instead of starting again. */
export type BarMemory = Map<number, { y: number; height: number }>;

type SpringBarProps = {
	x?: number;
	y?: number;
	width?: number;
	height?: number;
	fill?: string;
	index?: number;
	best: boolean;
	/** Dim everything but the best bar. */
	spotlight?: boolean;
	memory: BarMemory;
};

function barPath(x: number, y: number, w: number, h: number): string {
	if (h < 0) return barPath(x, y + h, w, -h);
	const r = Math.max(0, Math.min(4, w / 2, h));
	return `M${x} ${y + h}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h}Z`;
}

export default function SpringBar({ x = 0, y = 0, width = 0, height = 0, fill, index = 0, best, spotlight = true, memory }: SpringBarProps) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const [start] = useState(() => memory.get(index) ?? { y: y + height, height: 0 });
	// Mounted after the section has already played: just be there.
	const [settled] = useState(() => state === "done" && !memory.has(index));
	const waiting = motionOn && (state === "armed" || state === "idle");
	const d = waiting ? barPath(x, y + height, width, 0) : barPath(x, y, width, height);

	useEffect(() => {
		memory.set(index, { y, height });
	}, [memory, index, y, height]);

	if (!(width > 0)) return null;
	return (
		<motion.path
			className={best && height > 0 ? "mo-best-bar" : undefined}
			fill={fill}
			fillOpacity={spotlight && !best ? 0.62 : 0.95}
			initial={motionOn && !settled ? { d: barPath(x, start.y, width, start.height) } : false}
			animate={{ d }}
			transition={motionOn ? { type: "spring", stiffness: 210, damping: 17, delay: start.height > 0 ? index * 0.015 : 0.05 + index * 0.045 } : { duration: 0 }}
		/>
	);
}

/** Index of the highest value, or -1 when every value is zero. */
export function bestIndex(data: readonly { value: number }[]): number {
	let best = -1;
	data.forEach((d, i) => {
		if (d.value > 0 && (best < 0 || d.value > data[best].value)) best = i;
	});
	return best;
}

/** Props for a recharts <Bar>: springing bars with the best one lit, or nothing for devices without the release. */
export function useSpringBars(data: readonly { value: number }[], { spotlight = true }: { spotlight?: boolean } = {}) {
	const released = useMatchday();
	const [memory] = useState<BarMemory>(() => new Map());
	const best = bestIndex(data);
	if (!released) return {};
	return {
		isAnimationActive: false,
		shape: (props: unknown) => {
			const p = props as SpringBarProps;
			return <SpringBar x={p.x} y={p.y} width={p.width} height={p.height} fill={p.fill} index={p.index} best={p.index === best} spotlight={spotlight} memory={memory} />;
		},
	};
}
