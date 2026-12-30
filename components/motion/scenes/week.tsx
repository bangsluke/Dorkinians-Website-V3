"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import { Burst, Face, gapFor, step, StepCount } from "@/components/motion/scenes/shared";
import { keepBall } from "@/lib/motion/keepBall";
import { fireSparks } from "@/lib/motion/particles";
import { isMotionOn } from "@/lib/motion/preference";
import type { PointsLine } from "@/lib/utils/fantasyPoints";
import { useEncore } from "@/lib/motion/useEncore";
import Ball from "@/components/motion/Ball";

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

/** The team keeps the ball for a while, now and then. Sits unseen on the pitch until it is passed. */
export function PitchBall({ pitch: pitchRef }: { pitch: RefObject<HTMLElement | null> }) {
	const ref = useRef<HTMLSpanElement>(null);
	useEncore(pitchRef, () => {
		const ball = ref.current;
		const pitch = pitchRef.current;
		return ball && pitch ? keepBall(pitch, ball, Array.from(pitch.querySelectorAll<HTMLElement>(PLAYER))) : undefined;
	});
	return (
		<span ref={ref} className='mo-keep-ball' aria-hidden='true'>
			<Ball size={22} />
		</span>
	);
}

/** Skips anything still moving inside `el`, so a picture of it is taken in its finished state. */
export async function settle(el: HTMLElement): Promise<void> {
	document.dispatchEvent(new Event("mo-settle"));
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

type TopThree = { playerName: string; score: number | null }[];

/** Two lines about the top three, made only from their scores. */
export function podiumStory(top: TopThree): [string, string] {
	const [one, two, three] = top.map((t) => Math.round(t.score ?? 0));
	const gap = one - two;
	const lead = gap === 0 ? (two === three ? "All three are level" : `${top[0].playerName} and ${top[1].playerName} are level`) : `${top[0].playerName} is ${gap} ${gap === 1 ? "point" : "points"} clear`;
	return [lead, `${(one + two + three).toLocaleString()} points between the three of them`];
}

/** When the month changes, whoever is still in the top three jumps to their new step. Others run off and new ones run on. */
function usePodiumChange(podium: RefObject<HTMLElement | null>, playKey: string): void {
	const before = useRef<{ key: string; who: Map<string, { x: number; y: number; copy: HTMLElement }> } | null>(null);
	useLayoutEffect(() => {
		const el = podium.current;
		if (!el) return;
		const people = Array.from(el.querySelectorAll<HTMLElement>("[data-who]"));
		const old = before.current;
		if (old?.key === playKey) return;
		const spotOf = (p: HTMLElement): { x: number; y: number } => ({ x: p.offsetLeft, y: p.offsetTop });
		before.current = {
			key: playKey,
			who: new Map(
				people.map((p) => {
					const copy = p.cloneNode(true) as HTMLElement;
					copy.setAttribute("aria-hidden", "true");
					copy.removeAttribute("data-who");
					return [p.dataset.who ?? "", { ...spotOf(p), copy }];
				}),
			),
		};
		if (!old || !isMotionOn() || typeof el.animate !== "function") return;
		const wide = el.offsetWidth;
		const runs: Animation[] = [];
		const copies: HTMLElement[] = [];
		people.forEach((p, i) => {
			const now = spotOf(p);
			const was = old.who.get(p.dataset.who ?? "");
			if (was) {
				const x = was.x - now.x;
				const y = was.y - now.y;
				if (x === 0 && y === 0) return;
				runs.push(p.animate([{ translate: `${x}px ${y}px` }, { translate: `${x / 2}px ${Math.min(y, 0) - 46}px`, scale: "1.08", offset: 0.5 }, { translate: "0 0" }], { duration: 560, delay: 120, easing: "ease-in-out", fill: "backwards" }));
			} else {
				runs.push(p.animate([{ translate: `${wide - now.x}px 30px`, opacity: 0 }, { translate: `${(wide - now.x) * 0.45}px -40px`, opacity: 1, offset: 0.55 }, { translate: "0 0" }], { duration: 620, delay: 360 + i * 110, easing: "ease-out", fill: "backwards" }));
			}
		});
		const still = new Set(people.map((p) => p.dataset.who));
		old.who.forEach(({ x, y, copy }, name) => {
			if (still.has(name)) return;
			Object.assign(copy.style, { position: "absolute", left: `${x}px`, top: `${y}px`, pointerEvents: "none" });
			el.append(copy);
			copies.push(copy);
			const run = copy.animate([{ translate: "0 0", opacity: 1 }, { translate: `${-x * 0.5 - 40}px -26px`, offset: 0.4 }, { translate: `${-x - 120}px 50px`, opacity: 0 }], { duration: 480, easing: "ease-in", fill: "both" });
			run.onfinish = () => copy.remove();
			runs.push(run);
		});
		return () => {
			runs.forEach((r) => r.cancel());
			copies.forEach((c) => c.remove());
		};
	}, [podium, playKey]);
}

/** Third, second, then first, and the crown lands last. After that the players change places when the month does. */
export function MonthPodium({ top, on, onPick }: { top: TopThree; /** Whose points are showing underneath: 0, 1 or 2. */ on?: number | null; onPick?: (place: number) => void }) {
	const ref = useRef<HTMLDivElement>(null);
	const [second, setSecond] = useState(false);
	const ready = top.length >= 3;
	usePodiumChange(ref, top.map((t) => `${t.playerName}:${t.score}`).join("|"));
	useEncore(ref, () => {
		const el = ref.current;
		if (!el || !isMotionOn()) return;
		const crown = el.querySelector<HTMLElement>(".sc-podium-crown");
		const faces = Array.from(el.querySelectorAll<HTMLElement>(".sc-podium .sc-face"));
		const runs = [
			crown?.animate([{ translate: "0 0", rotate: "0deg" }, { translate: "0 -46px", rotate: "360deg", easing: "ease-in" }, { translate: "0 0", rotate: "720deg" }], { duration: 860, easing: "ease-out" }),
			...faces.map((f, i) => (i === 1 ? f.animate([{ translate: "0 0" }, { translate: "0 -9px" }, { translate: "0 0" }], { duration: 360, delay: 780 }) : f.animate([{ rotate: "0deg" }, { rotate: "-9deg" }, { rotate: "9deg" }, { rotate: "-6deg" }, { rotate: "0deg" }], { duration: 800, delay: 860 }))),
		];
		const timers = [setTimeout(() => fireSparks(crown, { count: 34, speed: 360 }), 850), setTimeout(() => setSecond(true), 1500), setTimeout(() => setSecond(false), 6500)];
		return () => {
			runs.forEach((r) => r?.cancel());
			timers.forEach(clearTimeout);
			setSecond(false);
		};
	});
	if (!ready) return null;
	return (
		<Reveal playKey='podium' length={3300}>
			<div ref={ref} data-encore='podium'>
				<div className='sc-podium'>
					{PLACES.map((p) => {
						const who = top[p.rank - 1];
						const order = 3 - p.rank;
						return (
							<button key={p.rank} type='button' style={step(order, { "--c": p.colour })} aria-pressed={on === p.rank - 1} onClick={() => onPick?.(p.rank - 1)} data-testid={`podium-${p.rank}`}>
								<div className='sc-podium-who' data-who={who.playerName}>
									{p.rank === 1 ? (
										<svg className='sc-podium-crown' viewBox='0 0 44 30' width='40' aria-hidden='true'>
											<path d='M3 27 0 6l11 9L22 0l11 15 11-9-3 21Z' fill='#f9ed32' stroke='#b98f1c' strokeWidth='1.5' />
										</svg>
									) : null}
									<Face name={who.playerName} size={p.size} ring={p.colour} zoom={false} />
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
							</button>
						);
					})}
				</div>
				<p key={String(second)} className='sc-podium-story'>
					{podiumStory(top)[second ? 1 : 0]}
				</p>
			</div>
		</Reveal>
	);
}

/** Where someone's points came from: a bar for each thing, the biggest first. What was lost is grey, and at the end. */
export function PointsFrom({ lines, playKey }: { lines: PointsLine[]; playKey: string }) {
	const most = Math.max(1, ...lines.map((l) => Math.abs(l.points)));
	return (
		<Reveal playKey={`points:${playKey}`} length={lines.length * 90 + 900} className='pk-points' data-testid='points-from'>
			{lines.map((l, i) => (
				<div key={l.stat} style={step(i)} data-lost={l.points < 0 || undefined}>
					<span>
						{l.stat}
						{l.count > 0 ? <small>{l.stat === "Minutes played" ? `${l.count} ${l.count === 1 ? "game" : "games"}` : l.count}</small> : null}
					</span>
					<i>
						<i style={{ width: `${Math.max(3, (Math.abs(l.points) / most) * 100)}%` }} />
					</i>
					<b>{l.points}</b>
				</div>
			))}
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
