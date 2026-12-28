"use client";

import { useRef, type ReactNode } from "react";
import { useOnReveal } from "@/components/motion/Reveal";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";

const FIRST_AT = 120;
const GAP = 430;
const LAND = 0.62;

/** When each place slams in, last to first, with a pause before the winner. */
export function slamAt(place: number, rows: number): number {
	return FIRST_AT + (rows - 1 - place) * GAP + (place === 0 && rows > 1 ? 330 : 0);
}

/** Sparks and "And in first place" for the countdown. The rows themselves are moved by app/touches.css. */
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
		const first = trs[0];
		let wait: HTMLElement | null = null;
		if (first && winner && rows > 1) {
			wait = document.createElement("p");
			wait.className = "mo-first-place";
			wait.setAttribute("aria-hidden", "true");
			wait.textContent = "And in first place";
			const at = first.getBoundingClientRect();
			const box = el.getBoundingClientRect();
			Object.assign(wait.style, { top: `${at.top - box.top}px`, height: `${at.height}px` });
			el.append(wait);
			wait.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: 620, delay: slamAt(0, rows) - 460, fill: "both" });
		}
		return () => {
			timers.forEach(clearTimeout);
			wait?.remove();
		};
	});
	return (
		<div ref={ref} className='relative'>
			{children}
		</div>
	);
}
