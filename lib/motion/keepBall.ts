import { isMotionOn } from "@/lib/motion/preference";

const PASS = 460;

/** The order a team passes the ball about: from the keeper, side to side up the pitch, and back again. */
export function passOrder(players: { x: number; y: number }[]): number[] {
	const all = players.map((p, i) => ({ ...p, i }));
	const rows = [...new Set(all.map((p) => Math.round(p.y)))].sort((a, b) => a - b);
	const out = rows.flatMap((y, r) => {
		const row = all.filter((p) => Math.round(p.y) === y).sort((a, b) => (r % 2 ? b.x - a.x : a.x - b.x));
		return row.map((p) => p.i);
	});
	return out.length > 1 ? [...out, out[0]] : out;
}

/** Passes `ball` from shirt to shirt, each one hopping as it arrives. `ball` is always there, unseen until it moves. */
export function keepBall(pitch: HTMLElement, ball: HTMLElement, players: HTMLElement[]): () => void {
	if (!isMotionOn() || players.length < 2 || typeof ball.animate !== "function") return () => {};
	const box = pitch.getBoundingClientRect();
	const spots = players.map((p) => {
		const r = p.getBoundingClientRect();
		return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height * 0.45 };
	});
	const order = passOrder(spots);
	const total = PASS * (order.length - 1);
	const runs = [
		ball.animate(
			order.map((k, i) => ({ transform: `translate(${spots[k].x - 11}px, ${spots[k].y - 11}px) rotate(${i * 380}deg)`, opacity: i === order.length - 1 ? 0 : 1, easing: "ease-in-out" })),
			{ duration: total },
		),
		...order.slice(1).map((k, i) =>
			players[k].animate([{ translate: "0 0", rotate: "0deg" }, { translate: "0 -13px", rotate: `${k % 2 ? 7 : -7}deg` }, { translate: "0 0", rotate: "0deg" }], { duration: 380, delay: PASS * (i + 1) - 110, easing: "ease-in-out" }),
		),
	];
	return () => runs.forEach((r) => r.cancel());
}
