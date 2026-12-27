"use client";

import { useEffect, useRef, type RefObject } from "react";
import Ball from "@/components/motion/Ball";
import { isMotionOn, useMatchday } from "@/lib/motion/preference";

const TRIGGER_PX = 74;
const MAX_PX = 118;

/** The element that would scroll if you dragged down from here. */
function scrollerOf(target: EventTarget | null, host: HTMLElement): HTMLElement {
	let el = target instanceof HTMLElement || target instanceof SVGElement ? (target as HTMLElement) : null;
	while (el && el !== host) {
		if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el;
		el = el.parentElement;
	}
	return host;
}

type PullToRefreshProps = { hostRef: RefObject<HTMLElement | null>; onRefresh: () => Promise<void> };

/** Pull down from the top to wind up the ball; let go and it is kicked away while the numbers update. */
export default function PullToRefresh({ hostRef, onRefresh }: PullToRefreshProps) {
	const released = useMatchday();
	const ballRef = useRef<HTMLDivElement>(null);
	const labelRef = useRef<HTMLSpanElement>(null);
	const refreshRef = useRef(onRefresh);
	useEffect(() => {
		refreshRef.current = onRefresh;
	});

	useEffect(() => {
		const host = hostRef.current;
		const ball = ballRef.current;
		if (!released || !host || !ball) return;
		let start: { x: number; y: number } | null = null;
		let pull = 0;
		let busy = false;

		const show = (px: number): void => {
			ball.style.opacity = String(Math.min(1, px / 36));
			ball.style.transform = `translate(-50%, ${px - 46}px) scaleY(${1 - Math.max(0, px - TRIGGER_PX) / 260})`;
			ball.style.setProperty("--spin", `${-px * 4}deg`);
			if (labelRef.current) labelRef.current.textContent = px >= TRIGGER_PX ? "Let go to refresh" : "Pull to refresh";
		};
		const reset = (): void => {
			start = null;
			pull = 0;
			ball.style.opacity = "0";
		};
		const down = (e: TouchEvent): void => {
			if (busy || e.touches.length !== 1) return;
			if (scrollerOf(e.target, host).scrollTop > 0 || host.scrollTop > 0) return;
			if (e.target instanceof Element && e.target.closest("[data-no-pull], [role='dialog'], canvas, input, textarea")) return;
			start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
		};
		const move = (e: TouchEvent): void => {
			if (!start) return;
			const dx = e.touches[0].clientX - start.x;
			const dy = e.touches[0].clientY - start.y;
			// Not a downward pull: leave it to scrolling and swiping.
			if (pull === 0 && (dy < 8 || Math.abs(dx) > dy)) {
				if (Math.abs(dx) > 10 || dy < -4) start = null;
				return;
			}
			pull = Math.max(0, Math.min(MAX_PX, dy * 0.5));
			show(pull);
		};
		const up = (): void => {
			if (!start) return;
			const kicked = pull >= TRIGGER_PX;
			if (!kicked) {
				reset();
				return;
			}
			start = null;
			pull = 0;
			busy = true;
			if (labelRef.current) labelRef.current.textContent = "Refreshing";
			if (isMotionOn() && typeof ball.animate === "function") {
				const from = ball.style.transform;
				ball.animate(
					[
						{ transform: from, opacity: 1 },
						{ transform: `translate(calc(-50% + 90px), -20px) rotate(300deg) scale(.8)`, opacity: 1, offset: 0.45 },
						{ transform: `translate(calc(-50% + 60vw), -140px) rotate(900deg) scale(.4)`, opacity: 0 },
					],
					{ duration: 620, easing: "cubic-bezier(.3,.1,.5,1)" },
				);
			}
			ball.style.opacity = "0";
			void refreshRef.current().finally(() => {
				busy = false;
				reset();
			});
		};
		host.addEventListener("touchstart", down, { passive: true });
		host.addEventListener("touchmove", move, { passive: true });
		host.addEventListener("touchend", up, { passive: true });
		host.addEventListener("touchcancel", reset, { passive: true });
		return () => {
			host.removeEventListener("touchstart", down);
			host.removeEventListener("touchmove", move);
			host.removeEventListener("touchend", up);
			host.removeEventListener("touchcancel", reset);
		};
	}, [released, hostRef]);

	if (!released) return null;
	return (
		<div ref={ballRef} className='mo-pull' data-testid='pull-to-refresh' aria-hidden='true'>
			<div className='mo-pull-ball'>
				<Ball size={34} />
			</div>
			<span ref={labelRef}>Pull to refresh</span>
		</div>
	);
}
