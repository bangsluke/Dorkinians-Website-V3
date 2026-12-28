"use client";

import { useEffect, useId, useState } from "react";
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
	/** Colour only the best bar, and leave the rest pale. */
	spotlight?: boolean;
	/** Small label over the best bar, e.g. "Your best". */
	tag?: string;
	/** How many bars there are, to keep the label inside the chart. */
	count?: number;
	/** The band this bar sits in, from recharts. */
	background?: { x?: number; width?: number };
	memory: BarMemory;
};

function barPath(x: number, y: number, w: number, h: number): string {
	if (h < 0) return barPath(x, y + h, w, -h);
	const r = Math.max(0, Math.min(4, w / 2, h));
	return `M${x} ${y + h}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h}Z`;
}

const PALE = "#dfe6e0";
/** Space a chart leaves above its bars for the label. */
export const TAG_SPACE = 28;

export default function SpringBar({ x = 0, y = 0, width = 0, height = 0, fill, index = 0, best, spotlight = true, tag, count = 1, background, memory }: SpringBarProps) {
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

	const clipId = useId();

	if (!(width > 0)) return null;
	const star = best && height > 0;
	const transition = motionOn ? { type: "spring" as const, stiffness: 210, damping: 17, delay: start.height > 0 ? index * 0.015 : 0.05 + index * 0.045 } : { duration: 0 };
	const bar = (
		<motion.path
			className={star ? "mo-bar mo-best-bar" : "mo-bar"}
			fill={spotlight && !best ? PALE : fill}
			fillOpacity={spotlight && !best ? 0.8 : 0.95}
			initial={motionOn && !settled ? { d: barPath(x, start.y, width, start.height) } : false}
			animate={{ d }}
			transition={transition}
		/>
	);
	if (!star) return bar;
	const tagWidth = (tag?.length ?? 0) * 6.2 + 14;
	const band = background?.width ?? width;
	const left = (background?.x ?? x) - index * band;
	const tagX = Math.min(Math.max(x + width / 2, left + tagWidth / 2), left + band * count - tagWidth / 2);
	return (
		<g>
			{bar}
			<clipPath id={clipId}>
				<path d={barPath(x, y, width, height)} />
			</clipPath>
			<g clipPath={`url(#${clipId})`} aria-hidden='true'>
				<path className='mo-bar-shine' d={`M${x} ${y + height}l${width * 0.35} ${-height}h${width * 0.5}l${-width * 0.35} ${height}Z`} />
			</g>
			{tag ? (
				<motion.g initial={motionOn && start.height > 0 ? { y: start.y } : false} animate={{ y }} transition={transition}>
					<g className='mo-best-tag'>
						<rect x={tagX - tagWidth / 2} y={-22} width={tagWidth} height={18} rx={9} />
						<text x={tagX} y={-9.2} textAnchor='middle'>
							{tag}
						</text>
					</g>
				</motion.g>
			) : null}
		</g>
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

/** What to call the highest bar: it is only a best when more of the stat is a good thing. */
export function bestTag(stat: string, yours = false): string {
	if (/conceded|own goal|yellow|red card|missed|loss|minutes per|^card/i.test(stat)) return "Most";
	return yours ? "Your best" : "Best";
}

/** The highest bar when it says where you did something most, not when you were at your best: one team against another. */
export function mostTag(stat: string): string {
	return bestTag(stat) === "Best" ? "Your most" : "Most";
}

/** Props for a recharts <Bar>: springing bars with the best one lit, or nothing for devices without the release. */
export function useSpringBars(data: readonly { value: number }[], { spotlight = true, tag }: { spotlight?: boolean; tag?: string } = {}) {
	const released = useMatchday();
	const [memory] = useState<BarMemory>(() => new Map());
	const best = bestIndex(data);
	if (!released) return {};
	const shape = (props: unknown) => {
		const p = props as SpringBarProps;
		return <SpringBar x={p.x} y={p.y} width={p.width} height={p.height} fill={p.fill} index={p.index} background={p.background} count={data.length} best={p.index === best} spotlight={spotlight} tag={tag} memory={memory} />;
	};
	// The bar being read keeps this shape too; recharts wraps it in .recharts-active-bar, which app/touches.css lights.
	return { isAnimationActive: false, shape, activeBar: shape };
}
