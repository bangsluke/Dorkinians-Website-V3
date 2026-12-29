"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/solid";
import Ball from "@/components/motion/Ball";
import Reveal from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import StatMark from "@/components/motion/StatMark";
import { Burst, Crest, Face, gapFor, step } from "@/components/motion/scenes/shared";
import { CREST_FEATHERS } from "@/lib/motion/crestPaths";
import { isMotionOn, useMatchday, useMotionOn } from "@/lib/motion/preference";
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

export type RaceRow = { playerName: string; count: number };

export function BadgeRace({ title, rows, playKey, diamonds = false, onPick }: { title: string; rows: RaceRow[]; playKey: string; diamonds?: boolean; onPick: (name: string) => void }) {
	const most = Math.max(1, ...rows.map((r) => r.count));
	return (
		<div>
			<h4 className='sub-title mb-3 text-base font-bold text-white md:text-lg'>{title}</h4>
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
									{diamonds ? <Diamonds count={r.count} from={i * 2} /> : null}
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

function Scored({ stat, value, one, many, children }: { stat: string; value: number; one: string; many: string; children: ReactNode }) {
	return (
		<span data-stat={stat} className={value > 0 ? undefined : "sc-squad-none"}>
			{children}
			<b>{value}</b>
			<span className='sr-only'> {value === 1 ? one : many}</span>
		</span>
	);
}

type SquadPlayer = { playerName: string; appearances: number; goals?: number; assists?: number };
type SquadSort = "appearances" | "goals" | "assists";
const SQUAD_SORTS: { by: SquadSort; label: string }[] = [
	{ by: "appearances", label: "Games" },
	{ by: "goals", label: "Goals" },
	{ by: "assists", label: "Assists" },
];

/** The squad with the most of something first. Level players go by games, then by name. */
export function sortSquad<T extends SquadPlayer>(players: T[], by: SquadSort): T[] {
	return [...players].sort((a, b) => (b[by] ?? 0) - (a[by] ?? 0) || b.appearances - a.appearances || a.playerName.localeCompare(b.playerName));
}

export function SquadDeal({ players, captains, playKey }: { players: SquadPlayer[]; captains: string[]; playKey: string }) {
	const [by, setBy] = useState<SquadSort | null>(null);
	const cards = useRef<HTMLDivElement>(null);
	const from = useRef<Map<string, { x: number; y: number }> | null>(null);
	const sortable = players.length > 1 && players.every((p) => p.goals != null && p.assists != null);
	// As dealt, the captain leads. Once a stat is picked, it is strictly in that order.
	const ordered = by ? sortSquad(players, by) : [...sortSquad(players, "appearances")].sort((a, b) => Number(captains.includes(b.playerName)) - Number(captains.includes(a.playerName)));
	const gap = gapFor(ordered.length, 90, 1900);

	const places = (): HTMLElement[] => Array.from(cards.current?.querySelectorAll<HTMLElement>("[data-player]") ?? []);
	const pick = (next: SquadSort): void => {
		from.current = new Map(places().map((el) => [el.dataset.player ?? "", { x: el.offsetLeft, y: el.offsetTop }]));
		setBy(next);
	};
	useLayoutEffect(() => {
		const was = from.current;
		from.current = null;
		if (!was || !isMotionOn()) return;
		places().forEach((el, i) => {
			const old = was.get(el.dataset.player ?? "");
			if (!old) return;
			const x = old.x - el.offsetLeft;
			const y = old.y - el.offsetTop;
			// Off the pile, across, and down in its new place. The new leader lands with a little more weight.
			el.animate?.(
				[
					{ transform: `translate(${x}px, ${y}px)` },
					{ transform: `translate(${x * 0.4}px, ${y * 0.4}px) scale(0.93)`, offset: 0.4 },
					{ transform: `scale(${i === 0 ? 1.06 : 1})`, offset: 0.8 },
					{ transform: "none" },
				],
				{ duration: 650, delay: Math.min(i, 15) * 25, easing: "cubic-bezier(.3,.9,.3,1)", fill: "backwards" },
			);
		});
	}, [by]);

	return (
		<>
			{sortable ? (
				<div role='group' aria-label='Sort the squad' className='mo-sorts'>
					{SQUAD_SORTS.map((s) => (
						<button key={s.by} type='button' className='house-pill' aria-pressed={(by ?? "appearances") === s.by} onClick={() => pick(s.by)}>
							{s.label}
						</button>
					))}
				</div>
			) : null}
			<div ref={cards}>
				<Reveal playKey={`squad:${playKey}`} length={gap * ordered.length + 1300} className='sc-squad' data-by={by ?? undefined} style={step(0, { "--gap": `${gap}ms` })}>
					{ordered.map((p, i) => {
						const captain = captains.includes(p.playerName);
						return (
							<div key={p.playerName} data-player={p.playerName} style={step(i, { "--dx": `${(1.5 - (i % 4)) * 80}px` })}>
								<div className='sc-squad-card'>
									<div className={captain ? "sc-squad-front sc-squad-captain" : "sc-squad-front"}>
										<Face name={p.playerName} size={52} />
										<b>{p.playerName}</b>
										{captain ? <span className='sc-squad-chip'>Captain</span> : null}
										<span data-stat='appearances'>
											{p.appearances} {p.appearances === 1 ? "app" : "apps"}
										</span>
										{p.goals != null && p.assists != null ? (
											<span className='sc-squad-scored'>
												<Scored stat='goals' value={p.goals} one='goal' many='goals'>
													<Ball size={15} />
												</Scored>
												<Scored stat='assists' value={p.assists} one='assist' many='assists'>
													<StatMark stat='Assists' size={17} light />
												</Scored>
											</span>
										) : null}
									</div>
									<div className='sc-squad-back' aria-hidden='true'>
										<Crest size={48} color='#1c8841' />
									</div>
								</div>
							</div>
						);
					})}
				</Reveal>
			</div>
		</>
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

/** The same random numbers every time, so the server and the browser draw the same town. */
function dice(seed: number): () => number {
	let s = seed;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const roll = dice(8);
const tidy = (n: number): number => Math.round(n * 10) / 10;
const ESTATES = Array.from({ length: 26 }, () => ({ x: tidy(roll() * 700 - 350), y: tidy(roll() * 700 - 350), width: tidy(30 + roll() * 50), height: tidy(20 + roll() * 40) }));
const TREES = Array.from({ length: 34 }, () => {
	const a = roll() * 7;
	const far = 150 + roll() * 180;
	return { cx: tidy(40 + Math.cos(a) * far), cy: tidy(Math.sin(a) * far), r: tidy(12 + roll() * 12) };
});
const HOUSES = Array.from({ length: 18 }, (_, i) => ({ x: -190 + (i % 3) * 26 - (Math.floor(i / 3) % 2) * 60, y: -330 + Math.floor(i / 3) * 70 }));

/** Dorking from above, then the lane, then the pitch, turning as it falls, and a cockerel pin dropped on the centre spot. */
export function PixhamDrop({ href }: { href: string }) {
	const lane = useId();
	return (
		<Reveal playKey='pixham' length={4300} className='mo-pixham'>
			<a href={href} target='_blank' rel='noopener noreferrer' aria-label='Navigate to Pixham'>
				<svg viewBox='-160 -195 320 390' aria-hidden='true'>
					<rect x='-160' y='-195' width='320' height='390' fill='#214a30' />
					<g className='mo-pixham-town' fill='none' strokeLinecap='round'>
						<path d='M-400-60C-200 40-100-90 60-20S260 90 400 10' stroke='#5aa0c8' strokeWidth='9' />
						<path d='M-400 180C-150 120-60 40 0 0S140-160 260-400M-90-400C-60-200-20-80 0 0S60 200 40 400' stroke='#e8d27a' strokeWidth='7' />
						{ESTATES.map((e, i) => (
							<rect key={i} {...e} rx='6' fill='#3b6b49' />
						))}
						<text x='-54' y='76'>
							Dorking
						</text>
					</g>
					<g className='mo-pixham-lane' fill='none'>
						<rect x='-400' y='-400' width='800' height='800' fill='#2c5a3a' />
						<path id={lane} d='M-400 150C-200 130-90 120-70 60S-90-200-60-400' stroke='#cfc9b0' strokeWidth='26' />
						<text className='mo-pixham-road' dy='5'>
							<textPath href={`#${lane}`} startOffset='56%'>
								Pixham Lane
							</textPath>
						</text>
						{HOUSES.map((e, i) => (
							<rect key={i} {...e} width='22' height='26' fill='#8a6a55' />
						))}
						{TREES.map((e, i) => (
							<circle key={i} {...e} fill='#1f7038' />
						))}
						<rect x='-45' y='-80' width='190' height='170' fill='#37904f' rx='8' />
					</g>
					<g className='mo-pixham-pitch' fill='none'>
						{Array.from({ length: 13 }, (_, i) => (
							<rect key={i} x='-200' y={-260 + i * 40} width='400' height='40.5' fill={i % 2 ? "#177034" : "#1a7a3a"} />
						))}
						<path d='M-140-190H140V190H-140ZM-140 0H140M-66-190V-130H66V-190M-66 190V130H66V190' stroke='#fff' strokeWidth='4' />
						<circle r='42' stroke='#fff' strokeWidth='4' />
					</g>
					<circle className='mo-pixham-ring' r='70' fill='none' stroke='#f9ed32' strokeWidth='5' />
					<g className='mo-pixham-pin'>
						<path d='M0 0C-14-20-28-32-28-50a28 28 0 0 1 56 0C28-32 14-20 0 0Z' fill='#f9ed32' stroke='#111' strokeWidth='4' />
						<svg x='-18' y='-70' width='36' height='40' viewBox='230 170 600 690' fill='#111'>
							{CREST_FEATHERS.map((d, i) => (
								<path key={i} d={d} />
							))}
						</svg>
					</g>
				</svg>
				<span className='mo-pixham-go'>
					{/* eslint-disable-next-line @next/next/no-img-element -- small static brand icon */}
					<img src='/icons/googlemaps.svg' alt='' width={24} height={24} />
					Navigate to Pixham
				</span>
			</a>
		</Reveal>
	);
}

/* ---------- More this way ---------- */

/** Round a row that runs off the side: an arrow and a shaded edge wherever there is more, and a bar for how far along it is. */
export function MoreThisWay({ label, children }: { label: string; children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const matchday = useMatchday();
	const [at, setAt] = useState({ from: 0, to: 1 });
	const [moved, setMoved] = useState(false);
	useEffect(() => {
		const row = ref.current?.firstElementChild;
		if (!matchday || !(row instanceof HTMLElement)) return;
		const look = (): void => {
			const whole = Math.max(1, row.scrollWidth);
			setAt({ from: row.scrollLeft / whole, to: Math.min(1, (row.scrollLeft + row.clientWidth) / whole) });
			if (row.scrollLeft > 12) setMoved(true);
		};
		look();
		row.addEventListener("scroll", look, { passive: true });
		const size = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(look);
		size?.observe(row);
		return () => {
			row.removeEventListener("scroll", look);
			size?.disconnect();
		};
	}, [matchday]);
	if (!matchday) return <>{children}</>;
	const go = (way: 1 | -1): void => {
		const row = ref.current?.firstElementChild;
		row?.scrollBy({ left: way * row.clientWidth * 0.7, behavior: isMotionOn() ? "smooth" : "auto" });
	};
	const fits = at.to - at.from > 0.99;
	return (
		<div ref={ref} className='mo-more'>
			{children}
			{fits ? null : (
				<>
					<button type='button' data-way='back' disabled={at.from < 0.01} aria-label={`Earlier ${label}`} onClick={() => go(-1)}>
						<ChevronLeftIcon aria-hidden='true' />
					</button>
					<button type='button' data-way='on' data-hint={!moved} disabled={at.to > 0.99} aria-label={`More ${label}`} onClick={() => go(1)}>
						<ChevronRightIcon aria-hidden='true' />
					</button>
					<div className='mo-more-bar' aria-hidden='true'>
						<i style={{ left: `${at.from * 100}%`, width: `${(at.to - at.from) * 100}%` }} />
					</div>
				</>
			)}
		</div>
	);
}
