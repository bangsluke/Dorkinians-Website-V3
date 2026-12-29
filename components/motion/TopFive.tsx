"use client";

import { useRef, type ReactNode } from "react";
import { useOnReveal } from "@/components/motion/Reveal";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";

const FIRST_AT = 120;
const GAP = 430;
const LAND = 0.62;

/** When each place slams in, last to first. */
export function slamAt(place: number, rows: number): number {
	return FIRST_AT + (rows - 1 - place) * GAP;
}

/** Sparks for the countdown. The rows themselves are moved by app/touches.css. */
export default function TopFive({ rows, winner, children }: { rows: number; winner: boolean; children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	useOnReveal(() => {
		const el = ref.current;
		if (!el) return;
		const trs = Array.from(el.querySelectorAll<HTMLElement>("tr[data-place]"));
		const timers = trs.map((tr, place) =>
			setTimeout(
				() => {
					if (place > 0 || !winner) {
						fireSparks(tr, { count: 12, speed: 300 });
						return;
					}
					fireSparks(tr, { count: 130, speed: 900 });
					fireConfetti(tr, { count: 80 });
				},
				slamAt(place, rows) + 340 * LAND,
			),
		);
		return () => {
			timers.forEach(clearTimeout);
		};
	});
	return (
		<div ref={ref} className='relative'>
			{children}
		</div>
	);
}
