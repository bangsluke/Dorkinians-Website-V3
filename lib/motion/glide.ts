import { isMotionOn } from "@/lib/motion/preference";

/** Milliseconds to run `distance` pixels down a list: long enough to see the names go by, never a wait. */
export function glideTime(distance: number): number {
	return Math.round(Math.min(1700, 500 + Math.sqrt(Math.abs(distance)) * 22));
}

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Runs a scrolling list down until `row` sits in the middle, then says so. A tap, wheel or key goes straight there.
 * Returns a way to stop it.
 */
export function glideTo(row: HTMLElement, onArrive: () => void): () => void {
	const scroller = row.closest<HTMLElement>(".overflow-y-auto");
	if (!scroller || !isMotionOn()) {
		row.scrollIntoView({ behavior: isMotionOn() ? "smooth" : "auto", block: "center" });
		onArrive();
		return () => {};
	}
	const from = scroller.scrollTop;
	const goal = (): number => {
		const middle = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - (scroller.clientHeight - row.offsetHeight) / 2;
		return Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, middle));
	};
	const to = goal();
	const time = Math.abs(to - from) < 4 ? 0 : glideTime(to - from);
	const events = ["pointerdown", "wheel", "keydown"] as const;
	let frame = 0;
	let start = 0;
	const stop = (): void => {
		cancelAnimationFrame(frame);
		events.forEach((e) => window.removeEventListener(e, skip, true));
	};
	const arrive = (): void => {
		stop();
		onArrive();
	};
	const skip = (): void => {
		scroller.scrollTop = goal();
		arrive();
	};
	const step = (now: number): void => {
		start ||= now;
		const t = time === 0 ? 1 : Math.min(1, (now - start) / time);
		scroller.scrollTop = from + (to - from) * easeInOut(t);
		if (t >= 1) return arrive();
		frame = requestAnimationFrame(step);
	};
	events.forEach((e) => window.addEventListener(e, skip, { capture: true, passive: true }));
	frame = requestAnimationFrame(step);
	return stop;
}
