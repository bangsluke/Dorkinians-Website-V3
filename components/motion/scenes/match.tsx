"use client";

import Image from "next/image";
import { useRef, type CSSProperties, type ReactNode } from "react";
import Ball from "@/components/motion/Ball";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import { Burst, step } from "@/components/motion/scenes/shared";

export type RunOutPlayer = { name: string; shortName: string; goals: number; assists: number; rating: string; ratingStyle: CSSProperties; keeper: boolean };

const RUN_MS = 1900;
const BALL_GAP = 320;

/** Every shirt comes from the tunnel at the bottom of the pitch to its place. */
function Tunnel() {
	const ref = useRef<HTMLSpanElement>(null);
	useOnReveal(() => {
		const pitch = ref.current?.parentElement;
		if (!pitch) return;
		const box = pitch.getBoundingClientRect();
		// Front row first, so nobody runs through anyone.
		const shirts = Array.from(pitch.querySelectorAll<HTMLElement>("[data-shirt]"));
		const runs = shirts.map((el, i) => {
			const r = el.getBoundingClientRect();
			const from = `translate(${box.left + box.width / 2 - r.left - r.width / 2}px, ${box.bottom - r.top}px) scale(.4)`;
			return el.animate([{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: "none", opacity: 1 }], { duration: 650, delay: 150 + i * 90, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
		});
		return () => runs.forEach((r) => r.cancel());
	});
	return <span ref={ref} hidden />;
}

/** How wide each letter of the site's lettering is, in ems, measured at the weight line-ups use. */
const LETTERS: [string, number][] = [["ijl ", 0.26], ["I.'\u2019", 0.33], ["ft", 0.35], ["r", 0.41], ["-", 0.47], ["s", 0.55], ["akxzLcJevyF", 0.58], ["w", 0.84], ["mM", 0.92], ["W", 1.04], ["ACUVGHNOQDXYK", 0.76]];

/** How wide a name is, in ems, less the slightly closer spacing it is written with. */
export function nameWidth(name: string): number {
	return Array.from(name).reduce((sum, c) => sum + (LETTERS.find(([letters]) => letters.includes(c))?.[1] ?? 0.64) - 0.02, 0);
}

/** The team runs out into formation, then balls drop on the scorers and the assists are marked. Tap a shirt for its rating. */
export function LineupRunsOut({ playKey, rows, onPick, testId, renderPick }: { playKey: string; rows: RunOutPlayer[][]; onPick: (name: string) => void; testId: string; renderPick: (name: string) => ReactNode }) {
	const goals = rows.flat().flatMap((p) => Array.from({ length: p.goals }, (_, i) => `${p.name}:${i}`));
	const gap = Math.min(BALL_GAP, 1600 / Math.max(goals.length, 1));
	const assistsAt = RUN_MS + goals.length * gap + 250;
	return (
		<Reveal playKey={`lineup:${playKey}`} length={assistsAt + 900} className='sc-lineup mt-2' data-testid={`${testId}-formation`}>
			<svg viewBox='0 0 320 420' preserveAspectRatio='none' className='sc-lineup-pitch' aria-hidden='true'>
				{Array.from({ length: 10 }, (_, i) => (
					<rect key={i} y={i * 42} width='320' height='42' fill={i % 2 ? "#177034" : "#1a7a3a"} />
				))}
				<path d='M0 210H320M90 0V56H230V0M90 420V364H230V420M202 210A42 42 0 1 1 202 209.9' fill='none' stroke='rgba(255,255,255,.4)' strokeWidth='2' vectorEffect='non-scaling-stroke' />
			</svg>
			<Tunnel />
			{rows.map((row, r) => (
				<div key={r} className='sc-lineup-row' style={{ "--n": row.length } as CSSProperties}>
					{row.map((p, i) => (
						<div key={`${i}-${p.name}`} data-shirt className='sc-lineup-player' style={{ "--ems": nameWidth(p.shortName) } as CSSProperties}>
							<button type='button' onClick={() => onPick(p.name)} data-testid={`${testId}-formation-player`} aria-label={`${p.name}, rating ${p.rating}${p.goals ? `, ${p.goals} scored` : ""}${p.assists ? `, ${p.assists} assisted` : ""}`}>
								<Image src={p.keeper ? "/totw-images/keeper-kit-small.webp" : "/totw-images/kit-small.webp"} alt='' width={160} height={212} unoptimized loading='eager' className='sc-lineup-shirt' />
								<span className='sc-lineup-rating' style={p.ratingStyle}>
									{p.rating}
								</span>
								<span className='sc-lineup-name'>
									<span>{p.shortName}</span>
								</span>
								{p.goals > 0 ? (
									<span className='sc-lineup-goals'>
										{Array.from({ length: p.goals }, (_, g) => {
											const at = RUN_MS + goals.indexOf(`${p.name}:${g}`) * gap;
											return (
												<span key={g} className='sc-lineup-ball' style={step(g, { "--at": `${at}ms` })}>
													<Ball size={18} />
													<Burst at={at + 190} count={24} speed={320} />
												</span>
											);
										})}
									</span>
								) : null}
								{p.assists > 0 ? (
									<span className='sc-lineup-assist sc-pop' style={{ animationDelay: `${assistsAt}ms` }}>
										A{p.assists > 1 ? p.assists : ""}
									</span>
								) : null}
							</button>
							{renderPick(p.name)}
						</div>
					))}
				</div>
			))}
		</Reveal>
	);
}
