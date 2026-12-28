"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useOnReveal } from "@/components/motion/Reveal";
import { isMotionOn } from "@/lib/motion/preference";

const PLAYER = '[data-testid="totw-player"]';
const GAP = 110;
const FLIGHT = 520;
/** When the first shirts of an XI walking on, or jogging on for a new week, are in place. The rest are by the time it is their turn. */
const LANDED = { walk: 1600, jog: 1650 };

/** Running totals as each shirt's points arrive, in proportion, ending exactly on `total` whatever the shirts add up to. */
export function countUp(points: number[], total: number): number[] {
	const sum = points.reduce((n, p) => n + p, 0);
	let so = 0;
	return points.map((p, i) => {
		so += p;
		return i === points.length - 1 || sum <= 0 ? total : Math.round((so / sum) * total);
	});
}

function fly(pitch: HTMLElement, total: HTMLElement, wait: number): () => void {
	const number = total.firstChild;
	const shell = total.closest<HTMLElement>("[data-points-shell]");
	const value = Number(total.dataset.value);
	const shirts = Array.from(pitch.querySelectorAll<HTMLElement>(PLAYER)).flatMap((el) => {
		const points = Number(el.dataset.points);
		return Number.isFinite(points) && points > 0 ? [{ el, points }] : [];
	});
	if (!number || !shell || !(value > 0) || shirts.length === 0 || typeof total.animate !== "function") return () => {};
	const steps = countUp(shirts.map((s) => s.points), value);
	const flying = new Set<HTMLElement>();
	const show = (n: number): void => {
		number.nodeValue = String(n);
	};
	show(0);
	const timers = shirts.map(({ el, points }, i) =>
		setTimeout(() => {
			const home = shell.getBoundingClientRect();
			const a = el.getBoundingClientRect();
			const b = total.getBoundingClientRect();
			const tag = document.createElement("b");
			tag.className = "mo-points-fly";
			tag.setAttribute("aria-hidden", "true");
			tag.textContent = `+${points}`;
			shell.append(tag);
			flying.add(tag);
			const from = { x: a.left - home.left + a.width / 2, y: a.top - home.top };
			const to = { x: b.left - home.left + b.width / 2, y: b.top - home.top + b.height / 2 };
			const at = (x: number, y: number, scale: number): string => `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%) scale(${scale})`;
			const run = tag.animate(
				[{ transform: at(from.x, from.y, 0.4), opacity: 0 }, { transform: at(from.x, from.y - 14, 1.15), opacity: 1, offset: 0.2 }, { transform: at((from.x + to.x) / 2 + 24, (from.y + to.y) / 2, 1), opacity: 1, offset: 0.6 }, { transform: at(to.x, to.y, 0.7), opacity: 0.3 }],
				{ duration: FLIGHT, easing: "ease-in" },
			);
			run.onfinish = () => {
				tag.remove();
				flying.delete(tag);
				show(steps[i]);
				total.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 140 });
			};
		}, wait + i * GAP),
	);
	const end = (): void => {
		timers.forEach(clearTimeout);
		flying.forEach((t) => t.remove());
		flying.clear();
		number.nodeValue = total.dataset.value ?? "";
		document.removeEventListener("pointerdown", end, true);
		document.removeEventListener("mo-settle", end);
	};
	timers.push(setTimeout(end, wait + shirts.length * GAP + FLIGHT + 200));
	document.addEventListener("pointerdown", end, true);
	document.addEventListener("mo-settle", end);
	return end;
}

/** Once the Team of the Week is in place, each shirt sends its points up to the total. Goes inside the pitch's Reveal. */
export default function PointsFly({ pitch, total, teamKey }: { pitch: RefObject<HTMLElement | null>; total: RefObject<HTMLElement | null>; teamKey: string }) {
	const before = useRef("");
	const stop = useRef<(() => void) | undefined>(undefined);
	const go = (wait: number): void => {
		stop.current?.();
		stop.current = isMotionOn() && pitch.current && total.current ? fly(pitch.current, total.current, wait) : undefined;
	};
	useOnReveal(() => go(LANDED.walk));
	useEffect(() => {
		const old = before.current;
		if (!teamKey || old === teamKey) return;
		before.current = teamKey;
		if (old) go(LANDED.jog);
		// Only a different team sets it off again.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [teamKey]);
	useEffect(() => () => stop.current?.(), []);
	return null;
}
