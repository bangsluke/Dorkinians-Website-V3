"use client";

import { useLayoutEffect, useRef } from "react";
import { useRevealState } from "@/components/motion/Reveal";
import { isMotionOn, useMatchday } from "@/lib/motion/preference";
import { rollDigits } from "@/lib/motion/roll";

type RollingNumberProps = {
	/** The finished, formatted text, e.g. "1,984" or "63%". Always in the page as real text. */
	value: string | number;
	/** Roll up from this instead of spinning up from nothing. */
	from?: string | number;
	/** Position in a group, to stagger. Worked out from its tile inside StatTiles. */
	index?: number;
	className?: string;
};

/** A number whose digits roll like a scoreboard: when its section arrives, and whenever the value changes. */
export default function RollingNumber({ value, from, index, className }: RollingNumberProps) {
	const text = String(value);
	const ref = useRef<HTMLSpanElement>(null);
	const shown = useRef<string | null>(null);
	const entered = useRef(false);
	const state = useRevealState();
	const released = useMatchday();

	useLayoutEffect(() => {
		const el = ref.current;
		if (!el || !released) return;
		const before = shown.current;
		const entering = state === "play" && !entered.current;
		if (state === "armed" || state === "idle") return;
		entered.current = true;
		shown.current = text;
		if (!isMotionOn()) return;
		if (entering) {
			const tile = el.closest(".mo-kpis > *");
			const place = index ?? (tile?.parentElement ? Array.prototype.indexOf.call(tile.parentElement.children, tile) : 0);
			return rollDigits(el, from == null ? null : String(from), text, { delay: place * 45 });
		}
		if (before != null && before !== text) return rollDigits(el, before, text, { duration: 650 });
	}, [text, state, released, from, index]);

	if (!released) return className ? <span className={className}>{text}</span> : <>{text}</>;
	return (
		<span ref={ref} className={`mo-num relative inline-block tabular-nums ${className ?? ""}`}>
			<span>{text}</span>
		</span>
	);
}
