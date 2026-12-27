import { useRef, type PointerEvent } from "react";
import { fireSparks } from "@/lib/motion/particles";
import { isMotionOn } from "@/lib/motion/preference";

/** How far a finger or mouse has to travel to count as a cut rather than a tap. */
export const CUT_PX = 56;

export function isCut(from: { x: number; y: number }, to: { x: number; y: number }): boolean {
	return Math.hypot(to.x - from.x, to.y - from.y) >= CUT_PX;
}

function drawSlash(line: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }): void {
	line.style.width = `${Math.hypot(to.x - from.x, to.y - from.y)}px`;
	line.style.transform = `translate(${from.x}px, ${from.y}px) rotate(${Math.atan2(to.y - from.y, to.x - from.x)}rad)`;
}

/**
 * Cutting across something to open it: spread the handlers on it, and ask `wasCut()` in its click handler, as a
 * mouse also clicks at the end of a cut. A bright line follows the finger.
 */
export function useCut(onCut: () => void) {
	const start = useRef<{ x: number; y: number; id: number } | null>(null);
	const line = useRef<HTMLElement | null>(null);
	const cutAt = useRef(-1000);

	const stop = (): void => {
		start.current = null;
		const el = line.current;
		line.current = null;
		if (!el) return;
		const fade = el.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" });
		if (fade) fade.onfinish = () => el.remove();
		else el.remove();
	};

	return {
		wasCut: (): boolean => performance.now() - cutAt.current < 400,
		handlers: {
			onPointerDown: (e: PointerEvent<HTMLElement>): void => {
				if (e.button === 0) start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
			},
			onPointerMove: (e: PointerEvent<HTMLElement>): void => {
				const from = start.current;
				if (!from || from.id !== e.pointerId) return;
				// A mouse button let go elsewhere never reaches us as a pointer-up.
				if (e.buttons === 0) return stop();
				const to = { x: e.clientX, y: e.clientY };
				if (isMotionOn() && Math.hypot(to.x - from.x, to.y - from.y) > 10) {
					if (!line.current) {
						line.current = document.createElement("i");
						line.current.className = "mo-slash";
						document.body.appendChild(line.current);
					}
					drawSlash(line.current, from, to);
				}
				if (!isCut(from, to)) return;
				start.current = null;
				cutAt.current = performance.now();
				fireSparks({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, { count: 40, speed: 420 });
				stop();
				onCut();
			},
			onPointerUp: stop,
			onPointerCancel: stop,
			onPointerLeave: stop,
		},
	};
}
