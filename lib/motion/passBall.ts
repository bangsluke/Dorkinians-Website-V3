import { isMotionOn } from "@/lib/motion/preference";

/** How long after the start each row of an answer gets the ball. Long lists are passed down faster, and the end of a very long one all at once. */
export function passTimes(rows: number): number[] {
	const gap = Math.min(330, 2300 / Math.max(1, Math.min(rows, 10)));
	return Array.from({ length: rows }, (_, i) => Math.round(150 + Math.min(i, 10) * gap));
}

/** Passes `ball` from row to row down a table, side to side, each row turning up as the ball reaches it. */
export function passDown(ball: HTMLElement, rows: HTMLElement[]): () => void {
	const wrap = ball.parentElement;
	if (!isMotionOn() || !wrap || rows.length === 0 || typeof ball.animate !== "function") return () => {};
	const times = passTimes(rows.length);
	const running = rows.map((r, i) => r.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1.02, offset: 0.7 }, { opacity: 1, scale: 1 }], { duration: 300, delay: times[i], easing: "ease-out", fill: "backwards" }));
	const box = wrap.getBoundingClientRect();
	const stops = rows.slice(0, 11).map((r, i) => {
		const at = r.getBoundingClientRect();
		return { x: i % 2 === 0 ? 26 : box.width - 26, y: at.top - box.top + at.height / 2, t: times[i] };
	});
	const total = stops[stops.length - 1].t + 420;
	const last = stops[stops.length - 1];
	const spots = [{ x: box.width - 26, y: stops[0].y - 50, t: 0 }, ...stops, { x: last.x < box.width / 2 ? box.width + 30 : -30, y: last.y + 20, t: total }];
	running.push(
		ball.animate(
			spots.map((s, i) => ({ transform: `translate(${s.x - 11}px, ${s.y - 11}px) rotate(${i * 260}deg)`, offset: s.t / total, opacity: i === spots.length - 1 ? 0 : 1, easing: "ease-in-out" })),
			{ duration: total },
		),
	);
	return () => running.forEach((a) => a.cancel());
}
