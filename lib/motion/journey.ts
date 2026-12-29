/** Where a car is as it drives a route, worked out from the drawn curve so the car, the line behind it and the camera all agree. */
export type Point = { x: number; y: number };
/** A cubic curve: a start, then two handles and an end for every stretch. */
export type Curve = readonly number[];

const EVERY = 60;

/** `count` places along the curve, the same distance apart. */
export function placesAlong(curve: Curve, count: number): Point[] {
	const fine: { p: Point; at: number }[] = [];
	let from: Point = { x: curve[0], y: curve[1] };
	let length = 0;
	for (let i = 2; i < curve.length; i += 6) {
		const [ax, ay, bx, by, x, y] = curve.slice(i, i + 6);
		for (let s = i === 2 ? 0 : 1; s <= EVERY; s++) {
			const t = s / EVERY;
			const u = 1 - t;
			const p = {
				x: u * u * u * from.x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x,
				y: u * u * u * from.y + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y,
			};
			const last = fine[fine.length - 1];
			if (last) length += Math.hypot(p.x - last.p.x, p.y - last.p.y);
			fine.push({ p, at: length });
		}
		from = { x, y };
	}
	let next = 0;
	return Array.from({ length: count }, (_, i) => {
		const want = (length * i) / (count - 1);
		while (next < fine.length - 1 && fine[next].at < want - 1e-9) next++;
		return fine[next].p;
	});
}

export function pathOf(curve: Curve): string {
	return `M${curve[0]} ${curve[1]}C${curve.slice(2).join(" ")}`;
}

/** Pulls away gently and brakes gently: how much of the way is done at a moment from 0 to 1. */
export const driven = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
/** The moment the car is this much of the way there. */
export const momentAt = (done: number): number => (done < 0.5 ? Math.sqrt(done / 2) : 1 - Math.sqrt((1 - done) / 2));

const CLOSE = 2.3;

/** The camera starts close on the car, follows it, and pulls back to the whole map as it arrives. In per cent of the map. */
export function cameraAt(car: Point, moment: number): string {
	const back = moment < 0.45 ? 0 : driven((moment - 0.45) / 0.55);
	const zoom = CLOSE + (1 - CLOSE) * back;
	const shift = (at: number): number => (50 - zoom * at) * (1 - back);
	return `translate(${shift(car.x).toFixed(2)}%, ${shift(car.y).toFixed(2)}%) scale(${zoom.toFixed(3)})`;
}

/** The car keeps its wheels down: it leans with the road, and turns round when the road goes the other way. */
export function carAt(here: Point, before: Point, after: Point, size: number): string {
	const left = after.x < before.x;
	const slope = (Math.atan2(after.y - before.y, Math.abs(after.x - before.x)) * 180) / Math.PI;
	const lean = Math.max(-28, Math.min(28, slope));
	return `translate(${here.x.toFixed(2)}px, ${here.y.toFixed(2)}px) scale(${left ? -size : size}, ${size}) rotate(${lean.toFixed(1)}deg)`;
}

const LANDMARKS = [
	{ name: "the length of the UK", miles: 600 },
	{ name: "the length of Europe", miles: 3411 },
	{ name: "once around the Earth", miles: 24901 },
	{ name: "the Moon", miles: 238900 },
];

/** The next thing these miles are on their way to, and how far there is to go. */
export function nextLandmark(miles: number): { name: string; toGo: number; share: number } | null {
	const next = LANDMARKS.find((l) => l.miles > miles);
	return next ? { name: next.name, toGo: Math.ceil(next.miles - miles), share: miles / next.miles } : null;
}
