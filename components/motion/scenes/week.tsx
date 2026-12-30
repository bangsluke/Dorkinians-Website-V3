"use client";

import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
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

type TopThree = { playerName: string; score: number | null }[];

/** Two lines about the top three, made only from their scores. */
export function podiumStory(top: TopThree): [string, string] {
	const [one, two, three] = top.map((t) => Math.round(t.score ?? 0));
	const gap = one - two;
	const lead = gap === 0 ? (two === three ? "All three are level" : `${top[0].playerName} and ${top[1].playerName} are level`) : `${top[0].playerName} is ${gap} ${gap === 1 ? "point" : "points"} clear`;
	return [lead, `${(one + two + three).toLocaleString()} points between the three of them`];
}

const PLACES = ["1st place", "2nd place", "3rd place"];

/** The winner on a gold trading card, with silver and bronze below. A tap turns a card over to the points on its back, and a new month deals new cards. */
export function MonthCards({ top, turned, onTurn, back }: { top: TopThree; /** Which card shows its back: 0, 1 or 2. */ turned?: number | null; onTurn?: (place: number) => void; back?: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const [second, setSecond] = useState(false);
	const dealt = useRef<string[] | null>(null);
	const names = top.map((t) => t.playerName).join("|");
	useLayoutEffect(() => {
		const now = names.split("|");
		const before = dealt.current;
		dealt.current = now;
		if (!before || !isMotionOn()) return;
		const runs = Array.from(ref.current?.querySelectorAll<HTMLElement>("[data-who]") ?? []).flatMap((card, i) =>
			before[i] === now[i] ? [] : [card.animate?.([{ transform: "perspective(900px) rotateY(-180deg)" }, { transform: "perspective(900px) rotateY(0deg)" }], { duration: 560, delay: (2 - i) * 120, easing: "cubic-bezier(.3,.9,.4,1)", fill: "backwards" })],
		);
		return () => runs.forEach((r) => r?.cancel());
	}, [names]);
	useEncore(ref, () => {
		if (!isMotionOn()) return;
		const runs = Array.from(ref.current?.querySelectorAll<HTMLElement>(".pk-card-shine") ?? []).map((s, i) => s.animate?.([{ translate: "-130% 0" }, { translate: "130% 0" }], { duration: 900, delay: i * 260, easing: "ease-in-out" }));
		const timers = [setTimeout(() => setSecond(true), 1500), setTimeout(() => setSecond(false), 6500)];
		return () => {
			runs.forEach((r) => r?.cancel());
			timers.forEach(clearTimeout);
			setSecond(false);
		};
	});
	if (top.length < 3) return null;
	return (
		<Reveal playKey='month-cards' length={2300}>
			<div ref={ref} data-encore='cards'>
				<div className='pk-cards'>
					{PLACES.map((place, i) => {
						const { playerName, score } = top[i];
						const over = turned === i;
						return (
							<button key={place} type='button' className='pk-card' style={step(2 - i)} data-who={playerName} aria-pressed={over} onClick={() => onTurn?.(i)} data-testid={`pom-card-${i + 1}`}>
								<span className='pk-card-in'>
									<span className='pk-card-front' aria-hidden={over}>
										<strong>
											{score != null ? Math.round(score) : "-"}
											<small>points</small>
										</strong>
										<Face name={playerName} size={i === 0 ? 104 : 64} ring='rgba(255, 255, 255, 0.85)' zoom={false} />
										<b>{playerName}</b>
										<small>{place}</small>
										<i className='pk-card-shine' aria-hidden='true' />
									</span>
									<span className='pk-card-back' aria-hidden={!over}>
										{over ? back : null}
									</span>
								</span>
								{i === 0 ? (
									<>
										<Burst at={1250} count={70} />
										<Burst at={1280} count={90} confetti />
									</>
								) : null}
							</button>
						);
					})}
				</div>
				<p key={String(second)} className='pk-story'>
					{podiumStory(top)[second ? 1 : 0]}
				</p>
			</div>
		</Reveal>
	);
}

/** Short enough for the back of a card. */
const SHORT: Record<string, string> = { "Minutes played": "Minutes", "Man of the Match": "MoM", "Goals scored": "Goals", "Clean Sheets": "Clean sheets", "Goals Conceded": "Conceded", "Penalties Saved": "Pens saved", "Penalties Missed": "Pens missed", "Penalties Conceded": "Pens given", "Yellow Cards": "Yellows", "Red Cards": "Reds", "Own Goals": "Own goals" };

/** The six squares on the back of a card. With more than that to show, the last one adds up what is left. */
export function backOfCard(lines: readonly PointsLine[]): { label: string; points: number }[] {
	const each = lines.map((l) => ({ label: SHORT[l.stat] ?? l.stat, points: l.points }));
	return each.length <= 6 ? each : [...each.slice(0, 5), { label: "The rest", points: each.slice(5).reduce((sum, l) => sum + l.points, 0) }];
}

/** Each source keeps its own colour, whoever is being looked at. Anything lost is striped grey. */
const COLOURS: Record<string, string> = { "Goals scored": "#f9ed32", Assists: "#4fc878", "Minutes played": "#d5ddd8", "Clean Sheets": "#6db8f0", "Man of the Match": "#ff9d5c", Saves: "#c9a7f5", "Penalties Saved": "#f59ac0" };
const LOST = "repeating-linear-gradient(135deg, #a9b3ad 0 5px, #929d97 5px 10px)";
const colourOf = (l: PointsLine): string => (l.points < 0 ? LOST : (COLOURS[l.stat] ?? "#8fd6c8"));

/** A whole score as one bar, a colour for each thing that made it, the biggest first and anything lost at the end. Tapping a colour shows its sum. */
export function PointsBar({ lines, playKey }: { lines: PointsLine[]; playKey: string }) {
	const [chosen, setChosen] = useState<string | null>(null);
	const now = lines.find((l) => l.stat === chosen) ?? lines[0];
	return (
		<Reveal playKey={`points:${playKey}`} length={lines.length * 110 + 900} className='pk-points' data-testid='points-from'>
			{now ? (
				<>
					<div className='pk-bar' role='group' aria-label='Where the points came from'>
						{lines.map((l, i) => (
							<button key={l.stat} type='button' style={{ ...step(i), flexGrow: Math.abs(l.points), background: colourOf(l) }} aria-pressed={l === now} aria-label={`${l.stat}, ${l.points} ${Math.abs(l.points) === 1 ? "point" : "points"}`} onClick={() => setChosen(l.stat)}>
								{l.points}
							</button>
						))}
					</div>
					<div key={now.stat} className='pk-sum' data-testid='points-sum'>
						<i style={{ background: colourOf(now) }} />
						<span>
							{now.stat}
							{now.working ? <small>{now.working}</small> : null}
						</span>
						<b>{now.points}</b>
					</div>
				</>
			) : null}
			<div className='pk-total' data-testid='points-total'>
				<span>
					Total
					{lines.length > 1 ? <small>Tap a colour to see its sum</small> : null}
				</span>
				<b>{lines.reduce((sum, l) => sum + l.points, 0)}</b>
			</div>
		</Reveal>
	);
}
