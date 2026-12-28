"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { shrinkOf } from "@/lib/motion/shrink";
import { useMotionOn } from "@/lib/motion/preference";

/**
 * The top of a scrolling page, such as a player's photo. It shrinks and fades as the page scrolls, then is gone.
 * It sits inside the scrolling part, so the space it leaves goes to the stats and nothing has to be laid out again.
 */
export default function ShrinkAway({ children, className }: { children: ReactNode; className?: string }) {
	const ref = useRef<HTMLDivElement>(null);
	const motionOn = useMotionOn();
	useEffect(() => {
		const el = ref.current;
		const scroller = el?.closest<HTMLElement>(".overflow-y-auto");
		if (!el || !scroller || !motionOn) return;
		let frame = 0;
		const update = (): void => {
			frame = 0;
			const { scale, opacity } = shrinkOf(scroller.scrollTop, el.offsetHeight);
			el.style.transform = scale === 1 ? "" : `scale(${scale})`;
			el.style.opacity = opacity === 1 ? "" : String(opacity);
		};
		const onScroll = (): void => {
			if (!frame) frame = requestAnimationFrame(update);
		};
		update();
		scroller.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			cancelAnimationFrame(frame);
			scroller.removeEventListener("scroll", onScroll);
			el.style.transform = "";
			el.style.opacity = "";
		};
	}, [motionOn]);
	return (
		<div ref={ref} className={className} style={{ transformOrigin: "50% 100%" }}>
			{children}
		</div>
	);
}
