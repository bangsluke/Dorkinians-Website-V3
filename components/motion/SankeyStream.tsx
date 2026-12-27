"use client";

import { useRevealState } from "@/components/motion/Reveal";
import { useMotionOn } from "@/lib/motion/preference";

type StreamLink = { index: number; pos0: number; pos1: number; thickness: number; value: number; source: { y1: number; color: string }; target: { y0: number } };

/** An extra layer for the vertical nivo Sankey: players run down each link in proportion to its size. */
export default function SankeyStream({ links }: { links: readonly StreamLink[] }) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	if (!motionOn || state !== "play") return null;
	const total = links.reduce((n, l) => n + l.value, 0) || 1;
	return (
		<g aria-hidden='true'>
			{links.flatMap((l, li) => {
				const count = Math.max(1, Math.min(9, Math.round((l.value / total) * 70)));
				return Array.from({ length: count }, (_, i) => {
					const shift = (((i * 0.618) % 1) - 0.5) * l.thickness * 0.8;
					const y0 = l.source.y1;
					const y1 = l.target.y0;
					const mid = (y0 + y1) / 2;
					const d = `M${l.pos0 + shift} ${y0}C${l.pos0 + shift} ${mid} ${l.pos1 + shift} ${mid} ${l.pos1 + shift} ${y1}`;
					return <circle key={`${li}-${i}`} r='3.2' fill='#fff' stroke='rgba(15,15,15,.6)' className='mo-stream' style={{ offsetPath: `path("${d}")`, animationDelay: `${i * 170 + (li % 5) * 60}ms` }} />;
				});
			})}
		</g>
	);
}
