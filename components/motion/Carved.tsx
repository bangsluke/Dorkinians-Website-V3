"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import { fireSparks } from "@/lib/motion/particles";

const DUST = ["#ffffff", "#e6ece7", "#cfd6d1"];
const CARVE_AT = 150;
const CARVE_MS = 700;
const CHIPS = 6;

/** Stone chips fly from the chisel as it crosses the name, then again as the number is stamped. */
function Chips({ late, children }: { late: number; children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	useOnReveal(() => {
		const el = ref.current;
		if (!el) return;
		const name = el.querySelector("[data-carve]");
		const number = el.querySelector("[data-stamp]");
		const timers = Array.from({ length: CHIPS }, (_, i) =>
			setTimeout(
				() => {
					const r = name?.getBoundingClientRect();
					if (r) fireSparks({ x: r.left + (r.width * (i + 0.5)) / CHIPS, y: r.top + r.height / 2 }, { count: 8, speed: 240, colors: DUST });
				},
				late + CARVE_AT + (i * CARVE_MS) / CHIPS,
			),
		);
		timers.push(setTimeout(() => fireSparks(number, { count: 26, speed: 360, colors: DUST }), late + CARVE_AT + CARVE_MS + 170));
		return () => timers.forEach(clearTimeout);
	});
	return <div ref={ref}>{children}</div>;
}

/** A club record cut into its own block of stone. `place` in the list sets how long it waits for the ones above. */
export default function Carved({ playKey, place, children }: { playKey: string; place: number; children: ReactNode }) {
	const late = Math.min(place, 3) * 280;
	return (
		<Reveal playKey={`carved:${playKey}`} length={1500 + late} className='mo-stone' style={{ "--late": `${late}ms` } as CSSProperties}>
			<Chips late={late}>{children}</Chips>
		</Reveal>
	);
}
