"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import { Burst, Face, gapFor, step, StepCount } from "@/components/motion/scenes/shared";
import { isMotionOn } from "@/lib/motion/preference";

const PLAYER = '[data-testid="totw-player"]';

/** When a different XI is on the pitch, the old one jogs off to the right and the new one jogs on from the left. */
export function useWeekChange(pitch: RefObject<HTMLElement | null>, teamKey: string): void {
	const before = useRef<{ key: string; players: HTMLElement[] } | null>(null);
	useLayoutEffect(() => {
		const el = pitch.current;
		if (!el || !teamKey) return;
		const players = Array.from(el.querySelectorAll<HTMLElement>(PLAYER));
		const old = before.current;
		before.current = {
			key: teamKey,
			players: players.map((p) => {
				const copy = p.cloneNode(true) as HTMLElement;
				copy.removeAttribute("data-testid");
				copy.setAttribute("aria-hidden", "true");
				copy.style.pointerEvents = "none";
				return copy;
			}),
		};
		if (!old || old.key === teamKey || !isMotionOn() || typeof el.animate !== "function") return;
		const wide = el.offsetWidth;
		const jog = (from: number, to: number): Keyframe[] =>
			Array.from({ length: 7 }, (_, i) => ({ translate: `${from + ((to - from) * i) / 6}px ${i % 2 ? -7 : 0}px`, rotate: i === 6 && to === 0 ? "0deg" : `${i % 2 ? 6 : -4}deg` }));
		const runs: Animation[] = [];
		old.players.forEach((p, i) => {
			el.appendChild(p);
			const run = p.animate(jog(0, wide), { duration: 620, delay: (i % 4) * 45, easing: "ease-in", fill: "both" });
			run.onfinish = () => p.remove();
			runs.push(run);
		});
		players.forEach((p) => {
			const y = parseFloat(p.style.top) || 0;
			const x = parseFloat(p.style.left) || 0;
			// Forwards first, and the player with furthest to go leads each row.
			const delay = 330 + y * 5 + (100 - x) * 2.2;
			runs.push(p.animate(jog(-wide * 0.95, 0), { duration: 680, delay, easing: "cubic-bezier(.2,.7,.3,1)", fill: "backwards" }));
			const points = p.querySelector<HTMLElement>(".font-bold");
			if (points) runs.push(points.animate([{ scale: 0 }, { scale: 1.5 }, { scale: 1 }], { duration: 320, delay: delay + 640, fill: "backwards", easing: "ease-out" }));
		});
		return () => {
			runs.forEach((r) => r.cancel());
			old.players.forEach((p) => p.remove());
		};
	}, [pitch, teamKey]);
}

/** Skips anything still moving inside `el`, so a picture of it is taken in its finished state. */
export async function settle(el: HTMLElement): Promise<void> {
	if (typeof el.getAnimations !== "function") return;
	el.getAnimations({ subtree: true }).forEach((a) => {
		if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish();
	});
	await new Promise((r) => requestAnimationFrame(() => r(null)));
}

export type ReceiptLine = { stat: string; value: number | string; points: number };
export type ReceiptGame = { title?: string; score?: string; rating?: React.ReactNode; lines: ReceiptLine[]; total?: number };

/** Each thing the player did prints in turn, with its points stamped on, and the total counts up. */
export function PlayerReceipt({ name, games, total }: { name: string; games: ReceiptGame[]; total: number }) {
	const lines = games.flatMap((g) => g.lines);
	const gap = gapFor(lines.length, 260, 2400);
	const start = 500;
	const running = lines.reduce<number[]>((sums, l) => [...sums, sums[sums.length - 1] + l.points], [0]);
	let at = 0;
	return (
		<Reveal playKey={`receipt:${name}:${total}:${lines.length}`} length={start + gap * lines.length + 900} className='sc-slip mx-auto max-w-lg' style={step(0, { "--gap": `${gap}ms` })}>
			<div className='sc-slip-face'>
				<Face name={name} size={104} />
			</div>
			{games.map((g, i) => (
				<section key={i} className={i > 0 ? "mt-5 border-t border-white pt-4" : ""}>
					{g.title ? (
						<header className='mb-2 text-center text-white'>
							<p className='text-xs md:text-sm'>{g.title}</p>
							{g.score ? <p className='mt-1 text-sm font-semibold md:text-base'>{g.score}</p> : null}
							{g.rating}
						</header>
					) : null}
					<ul>
						{g.lines.map((l) => (
							<li key={l.stat} style={step(at++)}>
								<span>
									{l.stat} <span className='text-white/60'>{l.value}</span>
								</span>
								<b className={l.points < 0 ? "text-red-300" : "text-dorkinians-yellow"}>
									{l.points > 0 ? "+" : ""}
									{l.points}
								</b>
							</li>
						))}
					</ul>
					{g.total != null ? (
						<p className='flex justify-between px-1 py-2 text-sm font-bold text-white'>
							Match Total <span>{g.total}</span>
						</p>
					) : null}
				</section>
			))}
			<div className='sc-total mt-4'>
				<span>TOTAL POINTS</span>
				<StepCount className='sc-total-number' value={String(total)} steps={[...running.slice(0, -1), total]} start={start + 180} gap={gap} />
				<Burst at={start + gap * lines.length + 200} count={total >= 15 ? 70 : 35} />
			</div>
		</Reveal>
	);
}

const PLACES = [
	{ rank: 2, height: 92, colour: "#cfd6e2", size: 52 },
	{ rank: 1, height: 126, colour: "#f9ed32", size: 64 },
	{ rank: 3, height: 66, colour: "#c98046", size: 50 },
];

/** Third, second, then first, and the crown lands last. */
export function MonthPodium({ top, playKey }: { top: { playerName: string; score: number | null }[]; playKey: string }) {
	if (top.length < 3) return null;
	return (
		<Reveal key={playKey} playKey={`podium:${playKey}`} length={3300} className='sc-podium'>
			{PLACES.map((p) => {
				const who = top[p.rank - 1];
				const order = 3 - p.rank;
				return (
					<div key={p.rank} style={step(order, { "--c": p.colour })}>
						<div className='sc-podium-who'>
							{p.rank === 1 ? (
								<svg className='sc-podium-crown' viewBox='0 0 44 30' width='40' aria-hidden='true'>
									<path d='M3 27 0 6l11 9L22 0l11 15 11-9-3 21Z' fill='#f9ed32' stroke='#b98f1c' strokeWidth='1.5' />
								</svg>
							) : null}
							<Face name={who.playerName} size={p.size} ring={p.colour} />
							<span>{who.playerName}</span>
							<b>{who.score != null ? Math.round(who.score) : "-"} pts</b>
							{p.rank === 1 ? (
								<>
									<Burst at={2250} count={70} />
									<Burst at={2280} count={90} confetti />
								</>
							) : null}
						</div>
						<div className='sc-podium-block sc-big' style={{ height: p.height }}>
							{p.rank}
						</div>
					</div>
				);
			})}
		</Reveal>
	);
}

/* ---------- Previous ten weeks: the scores flap over ---------- */

/** A score that flaps through a few others like an old scoreboard before it stops on its own. */
export function FlapScore({ value, index }: { value: number; index: number }) {
	const ref = useRef<HTMLSpanElement>(null);
	useOnReveal(() => {
		const el = ref.current;
		const text = el?.firstChild;
		if (!el || !text) return;
		const flips = 5 + index;
		const timers = Array.from({ length: flips }, (_, k) =>
			setTimeout(() => {
				text.nodeValue = String(k === flips - 1 ? value : Math.max(0, value - 30 + ((index * 17 + k * 23) % 61)));
				el.style.opacity = "1";
				el.animate?.([{ transform: "perspective(200px) rotateX(-80deg)" }, { transform: "perspective(200px) rotateX(0)" }], { duration: 95 });
			}, 250 + index * 90 + k * 110),
		);
		el.style.opacity = "0";
		return () => {
			timers.forEach(clearTimeout);
			text.nodeValue = String(value);
			el.style.opacity = "";
		};
	});
	return (
		<span className='sc-flap'>
			<span ref={ref}>{value}</span>
		</span>
	);
}

/** When the last of `count` scores has stopped, in ms. */
export function flapEnd(count: number): number {
	return 250 + Math.max(0, count - 1) * 90 + (4 + Math.max(0, count - 1)) * 110;
}
