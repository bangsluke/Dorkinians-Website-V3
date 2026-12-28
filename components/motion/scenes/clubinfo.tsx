"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Ball from "@/components/motion/Ball";
import Reveal from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { Burst, Crest, Face, gapFor, step } from "@/components/motion/scenes/shared";
import { CREST_FEATHERS } from "@/lib/motion/crestPaths";
import { useMotionOn } from "@/lib/motion/preference";
import { turnTrophies } from "@/lib/motion/turnTrophies";

/* ---------- Club details: the corner flag ---------- */

export function CornerFlag({ facts }: { facts: [string, string][] }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const motionOn = useMotionOn();
	useEffect(() => {
		const canvas = ref.current;
		const g = canvas?.getContext("2d");
		if (!canvas || !g) return;
		const badge = new Image();
		badge.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="200 200 624 624" fill="#1c8841">${CREST_FEATHERS.map((d) => `<path d="${d}"/>`).join("")}</svg>`)}`;
		let frame = 0;
		const draw = (ms: number): void => {
			const t = ms / 1000;
			g.clearRect(0, 0, 480, 280);
			for (let x = 0; x < 300; x += 2) {
				const k = x / 300;
				const wave = x * 0.026 - t * 6;
				const y = 30 + Math.sin(wave) * 16 * k + k * 14;
				const h = 170 * (1 - k * 0.18);
				g.fillStyle = `hsl(56 94% ${59 + Math.cos(wave) * 9 * k}%)`;
				g.fillRect(x, y, 2.6, h);
				if (x > 70 && x < 230 && badge.complete && badge.naturalWidth) g.drawImage(badge, ((x - 70) * 200) / 160, 0, 2.5, 200, x, y + 10, 2.6, h - 20);
			}
		};
		const loop = (ms: number): void => {
			draw(ms);
			frame = requestAnimationFrame(loop);
		};
		badge.onload = () => draw(performance.now());
		draw(0);
		if (!motionOn) return;
		const seen = new IntersectionObserver(([e]) => {
			cancelAnimationFrame(frame);
			if (e.isIntersecting) frame = requestAnimationFrame(loop);
		});
		seen.observe(canvas);
		return () => {
			seen.disconnect();
			cancelAnimationFrame(frame);
			badge.onload = null;
		};
	}, [motionOn]);
	return (
		<Reveal playKey='corner-flag' length={1700} className='mb-4'>
			<div className='sc-corner' aria-hidden='true'>
				<svg viewBox='0 0 900 190'>
					<path d='M60 178 900 38M60 178l240 32' stroke='rgba(255,255,255,.75)' strokeWidth='4' fill='none' />
					<path d='M60 178V20' stroke='#fff' strokeWidth='6' strokeLinecap='round' />
				</svg>
				<canvas ref={ref} width={480} height={280} />
			</div>
			<dl className='mt-3 space-y-1.5'>
				{facts.map(([name, value], i) => (
					<div key={name} className='sc-row sc-fact' style={step(i)}>
						<dt className='text-white/80'>{name}</dt>
						<dd className='font-bold'>{value}</dd>
					</div>
				))}
			</dl>
		</Reveal>
	);
}

/* ---------- Badge leaderboard race ---------- */

function Diamonds({ count, from }: { count: number; from: number }) {
	if (count < 1) return null;
	const drawn = Math.min(count, 5);
	return (
		<span className='sc-diamonds' role='img' aria-label={`${count} diamond ${count === 1 ? "badge" : "badges"}`}>
			{Array.from({ length: drawn }, (_, i) => (
				<svg key={i} width='15' height='14' viewBox='0 0 18 16' style={step(from + i)}>
					<path d='M4 0h10l4 5-9 11L0 5Z' fill='#9fe8ff' />
					<path d='M4 0 6 5h6l2-5M0 5h18M6 5l3 11 3-11' stroke='#3aa5cf' strokeWidth='1' fill='none' />
				</svg>
			))}
			{count > drawn ? <span className='text-xs font-semibold text-white'>+{count - drawn}</span> : null}
		</span>
	);
}

export type RaceRow = { playerName: string; count: number; diamonds?: number };

export function BadgeRace({ title, rows, playKey, onPick }: { title: string; rows: RaceRow[]; playKey: string; onPick: (name: string) => void }) {
	const most = Math.max(1, ...rows.map((r) => r.count));
	return (
		<div>
			<h4 className='mb-3 text-base font-bold text-white md:text-lg'>{title}</h4>
			<Reveal playKey={`badge-race:${playKey}`} length={3000}>
				<ol className='space-y-2'>
					{rows.map((r, i) => (
						<li key={r.playerName}>
							<button type='button' className='sc-race' style={step(i)} onClick={() => onPick(r.playerName)}>
								<i style={{ width: `${Math.max(14, (r.count / most) * 100)}%` }} />
								{i === 0 ? <span className='sc-shine' style={step(0, { "--at": "1.7s" })} /> : null}
								<b className='sc-big w-6 text-center text-xl'>{i + 1}</b>
								<Face name={r.playerName} size={44} />
								<span className='min-w-0 flex-1'>
									<span className='block truncate font-bold'>{r.playerName}</span>
									<Diamonds count={r.diamonds ?? 0} from={i * 2} />
								</span>
								<b className='sc-big text-3xl text-dorkinians-yellow'>
									<RollingNumber value={r.count} index={i * 3} />
								</b>
							</button>
						</li>
					))}
				</ol>
			</Reveal>
		</div>
	);
}

/* ---------- A player's awards or captaincies in order ---------- */

export function CareerTimeline({ items, playKey }: { items: { season: string; title: string; gold?: boolean }[]; playKey: string }) {
	const gap = gapFor(items.length, 330, 2400);
	return (
		<Reveal playKey={`timeline:${playKey}`} length={gap * items.length + 900} className='sc-career' style={step(0, { "--gap": `${gap}ms`, "--roll": `${gap * items.length + 150}ms` })}>
			<div className='sc-career-line' aria-hidden='true'>
				<i />
				<span>
					<Ball size={24} />
				</span>
			</div>
			<ul>
				{items.map((it, i) => (
					<li key={i} className={it.gold ? "sc-career-gold" : undefined} style={step(i)}>
						<span>{it.season}</span>
						<b>{it.title}</b>
						{it.gold && i < 6 ? <Burst at={gap * (i + 1) + 120} count={26} speed={340} /> : null}
					</li>
				))}
			</ul>
		</Reveal>
	);
}

/* ---------- Title winning squads, dealt as cards ---------- */

export function SquadDeal({ players, captains, playKey }: { players: { playerName: string; appearances: number }[]; captains: string[]; playKey: string }) {
	const ordered = [...players].sort((a, b) => Number(captains.includes(b.playerName)) - Number(captains.includes(a.playerName)) || b.appearances - a.appearances);
	const gap = gapFor(ordered.length, 90, 1900);
	return (
		<Reveal playKey={`squad:${playKey}`} length={gap * ordered.length + 1300} className='sc-squad' style={step(0, { "--gap": `${gap}ms` })}>
			{ordered.map((p, i) => {
				const captain = captains.includes(p.playerName);
				return (
					<div key={p.playerName} style={step(i, { "--dx": `${(1.5 - (i % 4)) * 80}px` })}>
						<div className='sc-squad-card'>
							<div className={captain ? "sc-squad-front sc-squad-captain" : "sc-squad-front"}>
								<Face name={p.playerName} size={52} />
								<b>{p.playerName}</b>
								{captain ? <span className='sc-squad-chip'>Captain</span> : null}
								<span>
									{p.appearances} {p.appearances === 1 ? "app" : "apps"}
								</span>
							</div>
							<div className='sc-squad-back' aria-hidden='true'>
								<Crest size={48} color='#1c8841' />
							</div>
						</div>
					</div>
				);
			})}
		</Reveal>
	);
}

/* ---------- Useful links ---------- */

/** What happens inside a link once it has been tapped: a yellow sweep, and the ball played along it and away. */
export function LinkKick({ children, kicked }: { children: ReactNode; kicked: number }) {
	return (
		<>
			{kicked > 0 ? (
				<span key={kicked} className='sc-kick' aria-hidden='true'>
					<i />
					<span>
						<Ball size={22} />
					</span>
				</span>
			) : null}
			{children}
		</>
	);
}

/* ---------- Trophy cabinet: trophies turn into the light ---------- */

/** Goes inside the cabinet, and turns its trophies as it is swiped. */
export function TrophyTurn() {
	const ref = useRef<HTMLSpanElement>(null);
	const motionOn = useMotionOn();
	useEffect(() => {
		const cabinet = ref.current?.parentElement;
		if (!cabinet || !motionOn) return;
		return turnTrophies(cabinet);
	}, [motionOn]);
	return <span ref={ref} hidden />;
}

/* ---------- Down onto the pitch ---------- */

const STREETS = "M-10 40C60 30 90 60 160 52S260 20 340 34M-10 128C50 120 100 142 150 130S260 112 340 134M44 -10C40 40 60 90 40 180M108 -10C120 50 100 100 116 180M222 -10C214 40 236 96 224 180M286 -10C292 60 276 120 290 180";
const BLOCKS = [[10, 8, 26, 20], [58, 10, 38, 22], [130, 12, 30, 24], [176, 14, 30, 20], [240, 6, 34, 18], [298, 10, 24, 18], [8, 56, 26, 40], [62, 66, 34, 20], [62, 96, 34, 18], [244, 56, 28, 36], [298, 58, 22, 44], [56, 146, 40, 20], [128, 146, 40, 22], [180, 144, 30, 22], [242, 142, 32, 22], [300, 148, 24, 18]];

/** From the town to the lane to the pitch, and a cockerel pin on the centre spot. The whole picture opens directions. */
export function PixhamDrop({ href }: { href: string }) {
	return (
		<Reveal playKey='pixham' length={3500}>
			<a href={href} target='_blank' rel='noopener noreferrer' className='mo-pixham mx-auto max-w-md' aria-label='Navigate to Pixham'>
				<svg viewBox='0 0 320 176' aria-hidden='true'>
					<g className='mo-pixham-world'>
						<rect x='-40' y='-40' width='400' height='260' fill='#1b4427' />
						{BLOCKS.map(([x, y, w, h]) => (
							<rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx='2' fill='#2b5a39' />
						))}
						<path d={STREETS} fill='none' stroke='#8fa899' strokeWidth='5' />
						<path d='M116 108C140 116 180 116 228 104' fill='none' stroke='#dfe6e0' strokeWidth='4' />
						<g fill='#0e3a1c'>
							{[134, 141, 148, 172, 179, 186].map((x) => (
								<circle key={x} cx={x} cy='105' r='2.4' />
							))}
						</g>
						<rect x='143.5' y='78.5' width='33' height='19' fill='#1c8841' />
						{[0, 1, 2, 3].map((i) => (
							<rect key={i} x={143.5 + i * 8.25} y='78.5' width='4.1' height='19' fill='#239a4c' />
						))}
						<g fill='none' stroke='#fff' strokeWidth='.22'>
							<path d='M145 79.7H175V96.3H145ZM160 79.7V96.3M145 84H149V92H145M175 84H171V92H175' />
							<circle cx='160' cy='88' r='2.6' />
						</g>
					</g>
					<text x='160' y='30'>
						Dorking
					</text>
					<text x='160' y='30'>
						Pixham Lane
					</text>
					<g className='mo-pixham-pin'>
						<path d='M160 88C151 74 145 68 145 58a15 15 0 0 1 30 0C175 68 169 74 160 88Z' fill='#f9ed32' stroke='#0f0f0f' strokeWidth='1.5' />
						<svg x='150' y='47' width='20' height='22' viewBox='230 170 600 690' fill='#0f0f0f'>
							{CREST_FEATHERS.map((d, i) => (
								<path key={i} d={d} />
							))}
						</svg>
					</g>
				</svg>
				<span className='mo-pixham-go flex min-h-[48px] items-center justify-center gap-2 bg-black/35 text-sm font-semibold md:text-base'>
					{/* eslint-disable-next-line @next/next/no-img-element -- small static brand icon */}
					<img src='/icons/googlemaps.svg' alt='' width={22} height={22} />
					Navigate to Pixham
				</span>
			</a>
		</Reveal>
	);
}
