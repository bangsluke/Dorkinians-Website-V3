"use client";

/**
 * The moving part of each Wrapped slide. Everything here moves with CSS (components/wrapped/moments.css) and rests
 * in its finished state, so pausing is `animation-play-state` and the share picture is just the animations removed.
 * WrappedExperience sets `data-wm="play|paused|still"` around the slide.
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BallShape } from "@/components/motion/Ball";
import { CarShape } from "@/components/motion/DistanceDrive";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";
import { reelFor } from "@/lib/motion/roll";
import { CREST_FEATHERS } from "@/lib/motion/crestPaths";
import { initialsOf } from "@/lib/motion/shapes";
import "./moments.css";

const vars = (v: Record<string, string | number>): CSSProperties => v as CSSProperties;
const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** A number whose digits roll up to their final place. */
export function Digits({ value, delay = 0, className = "" }: { value: string | number; delay?: number; className?: string }) {
	const text = typeof value === "number" ? value.toLocaleString("en-GB") : value;
	return (
		<span className={`wm-digits ${className}`}>
			<span className='sr-only'>{text}</span>
			<span aria-hidden='true'>
				{[...text].map((c, i) =>
					/\d/.test(c) ? (
						<span key={i} className='wm-digit'>
							<span className='wm-reel' style={vars({ "--n": reelFor(Number(c)).length - 1, "--d": `${delay + i * 90}ms` })}>
								{reelFor(Number(c)).map((d, k) => (
									<span key={k}>{d}</span>
								))}
							</span>
						</span>
					) : (
						<span key={i}>{c}</span>
					),
				)}
			</span>
		</span>
	);
}

/** 1: the season's matches slammed down as one huge number. */
export function MatchCount({ matches }: { matches: number }) {
	return (
		<div className='wm-hero' onAnimationEnd={(e) => e.animationName === "wm-slam" && fireSparks(e.currentTarget, { count: 46, speed: 620 })}>
			<span className='wm-hero-number wm-slam text-[#E8C547]'>
				<Digits value={num(matches)} />
			</span>
			<span className='text-lg font-semibold text-white'>{matches === 1 ? "match" : "matches"}</span>
		</div>
	);
}

/** 2: a stand of a hundred players. Everyone you out-played turns mint; you are the one in yellow. */
export function Crowd({ percentile }: { percentile: number }) {
	const beaten = Math.max(0, Math.min(99, Math.round(num(percentile))));
	return (
		<svg viewBox='0 0 200 124' className='wm-art' role='img' aria-label={`${beaten} of every 100 players behind you`}>
			{Array.from({ length: 100 }, (_, i) => {
				const row = 9 - Math.floor(i / 10);
				const me = i === beaten;
				return (
					<g key={i} transform={`translate(${12 + (i % 10) * 19.5} ${10 + row * 11.6})`}>
						<g className={me ? "wm-fan-me" : i < beaten ? "wm-fan" : undefined} style={vars({ "--d": `${350 + (me ? beaten * 16 + 250 : i * 16)}ms` })} fill={me ? "#F9ED32" : i < beaten ? "#5DCAA5" : "rgba(255,255,255,.2)"}>
							<circle cy='-3.6' r='2.5' />
							<path d='M-4 4.6C-4 .6-2.4-.6 0-.6S4 .6 4 4.6Z' />
						</g>
					</g>
				);
			})}
		</svg>
	);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 3: pages tear off the calendar until it reaches your best month. */
export function CalendarFlip({ month }: { month: string }) {
	const [name, ...rest] = (month ?? "").split(" ");
	const at = MONTHS.findIndex((m) => m.slice(0, 3).toLowerCase() === name.slice(0, 3).toLowerCase());
	if (at < 0) return null;
	const before = [4, 3, 2, 1].map((back) => MONTHS[(at - back + 12) % 12]);
	const page = (label: string, year: string): ReactNode => (
		<>
			<span className='wm-page-top' />
			<span className='wm-page-name'>{label.slice(0, 3)}</span>
			<span className='wm-page-year'>{year}</span>
		</>
	);
	return (
		<div className='wm-calendar' aria-hidden='true'>
			<div className='wm-page'>{page(MONTHS[at], rest.join(" "))}</div>
			{before.map((m, i) => (
				<div key={m} className='wm-page wm-page-off' style={vars({ "--d": `${250 + i * 230}ms`, zIndex: 5 - i })}>
					{page(m, "")}
				</div>
			))}
		</div>
	);
}

/** 4: you and your most-played-with teammate swap passes, then crash together. */
export function Partners({ me, partner, winRate }: { me: string; partner: string; winRate: number }) {
	const rate = Math.max(0, Math.min(100, num(winRate)));
	return (
		<div className='w-full' aria-hidden='true'>
			<svg viewBox='0 0 280 104' className='wm-art' onAnimationEnd={(e) => e.animationName === "wm-crash-left" && fireSparks(e.currentTarget, { count: 40, speed: 560 })}>
				<g className='wm-crash-left'>
					<circle cx='108' cy='52' r='40' fill='#1c8841' stroke='#E8C547' strokeWidth='3' />
					<text x='100' y='53' className='wm-initials' fill='#fff'>
						{initialsOf(me)}
					</text>
				</g>
				<g className='wm-crash-right'>
					<circle cx='172' cy='52' r='40' fill='#E8C547' stroke='#12180e' strokeWidth='3' />
					<text x='180' y='53' className='wm-initials' fill='#12180e'>
						{initialsOf(partner)}
					</text>
				</g>
				<g className='wm-pass'>
					<g transform='translate(140 52) scale(.17)'>
						<BallShape />
					</g>
				</g>
			</svg>
			<span className='wm-bar mt-1'>
				<span style={{ width: `${rate}%` }} />
			</span>
		</div>
	);
}

/** 12: home and away slam in from their own side; whichever won more pushes the line across. */
export function SplitPush({ home, away }: { home: number; away: number }) {
	const share = num(home) + num(away) > 0 ? (num(home) / (num(home) + num(away))) * 100 : 50;
	return (
		<div className='wm-split' style={vars({ "--share": `${Math.max(18, Math.min(82, share))}%` })} aria-hidden='true'>
			<div className='wm-split-home'>
				<span>HOME</span>
				<b>{Math.round(num(home))}%</b>
			</div>
			<div className='wm-split-away'>
				<span>AWAY</span>
				<b>{Math.round(num(away))}%</b>
			</div>
		</div>
	);
}

const TYPES = ["The Engine", "The Creator", "The Brick Wall", "The Sniper", "The Metronome", "The Closer", "The Yard Dog", "The Playmaker", "The Ironman"];

function Gear({ x, y, size, back }: { x: number; y: number; size: number; back?: boolean }) {
	return (
		<g transform={`translate(${x} ${y}) scale(${size})`}>
			<g className={back ? "wm-gear wm-gear-back" : "wm-gear"}>
				{Array.from({ length: 8 }, (_, i) => (
					<rect key={i} x='-6' y='-36' width='12' height='14' rx='2' transform={`rotate(${i * 45})`} fill='rgba(232,197,71,.32)' />
				))}
				<circle r='26' fill='none' stroke='rgba(232,197,71,.32)' strokeWidth='9' />
			</g>
		</g>
	);
}

/** 5: the gears turn and a reel of player types spins until it stops on yours. */
export function TypeReel({ type }: { type: string }) {
	const list = [...TYPES.filter((t) => t !== type), type];
	return (
		<div className='wm-reel-box'>
			<svg viewBox='0 0 300 90' className='absolute inset-0 h-full w-full' aria-hidden='true'>
				<Gear x={24} y={42} size={0.95} />
				<Gear x={60} y={78} size={0.55} back />
				<Gear x={278} y={44} size={1} back />
			</svg>
			<h2 className='wm-reel-window text-[#5DCAA5]'>
				<span className='sr-only'>{type}</span>
				<span className='wm-types' aria-hidden='true' style={vars({ "--n": list.length - 1 })}>
					{list.map((t) => (
						<span key={t}>{t}</span>
					))}
				</span>
			</h2>
		</div>
	);
}

/** 6: the rating sweeps up its dial. */
export function RatingDial({ rating }: { rating: number }) {
	const r = Math.max(0, Math.min(10, num(rating)));
	return (
		<div className='relative'>
			<svg viewBox='0 0 200 112' className='wm-art' aria-hidden='true' onAnimationEnd={(e) => e.animationName === "wm-dial" && r >= 8 && fireSparks(e.currentTarget, { count: 50, speed: 620 })}>
				<path d='M18 102A82 82 0 0 1 182 102' pathLength='1' fill='none' stroke='rgba(255,255,255,.14)' strokeWidth='16' strokeLinecap='round' />
				<path d='M18 102A82 82 0 0 1 182 102' pathLength='1' fill='none' stroke='#E8C547' strokeWidth='16' strokeLinecap='round' className='wm-dial' style={{ strokeDasharray: `${r / 10} 2` }} />
			</svg>
			<span className='absolute inset-x-0 bottom-0 text-center text-5xl font-extrabold leading-none text-[#E8C547]'>
				<Digits value={rating == null ? "-" : r.toFixed(1)} delay={150} />
			</span>
		</div>
	);
}

/** 11: +3 and +1 tiles drop in and the points add up. */
export function PointsTally({ wins, draws, points }: { wins: number; draws: number; points: number }) {
	const tiles = [...Array<number>(num(wins)).fill(3), ...Array<number>(num(draws)).fill(1)].slice(0, 26);
	if (num(points) <= 0) return null;
	return (
		<div className='mb-3 flex items-center gap-3' aria-hidden='true'>
			<div className='shrink-0 text-center'>
				<span className='text-5xl font-extrabold leading-none text-[#5DCAA5]'>
					<Digits value={num(points)} delay={300 + tiles.length * 45} />
				</span>
				<span className='block text-xs text-white/75'>points</span>
			</div>
			<div className='flex flex-wrap gap-1'>
				{tiles.map((t, i) => (
					<span key={i} className='wm-point' style={vars({ "--d": `${200 + i * 60}ms`, background: t === 3 ? "#1c8841" : "#7a6a1f" })}>
						+{t}
					</span>
				))}
			</div>
		</div>
	);
}

/** 10: a match on the pitch-side screen. */
export function MatchScreen() {
	const dot = (cls: string, x: number, y: number, fill: string): ReactNode => <circle className={cls} cx={x} cy={y} r='4.5' fill={fill} stroke='rgba(0,0,0,.35)' />;
	return (
		<svg viewBox='0 0 240 116' className='wm-art wm-screen' aria-hidden='true'>
			<rect x='2' y='2' width='236' height='112' rx='9' fill='#080b07' stroke='#E8C547' strokeWidth='3' />
			<g className='wm-screen-on'>
				<rect x='9' y='9' width='222' height='98' rx='3' fill='#17622f' />
				<path d='M120 9V107M9 34H40V82H9M231 34H200V82H231' stroke='rgba(255,255,255,.45)' strokeWidth='1.5' fill='none' />
				<circle cx='120' cy='58' r='18' stroke='rgba(255,255,255,.45)' strokeWidth='1.5' fill='none' />
				{dot("wm-p1", 58, 80, "#F9ED32")}
				{dot("wm-p2", 104, 28, "#F9ED32")}
				{dot("wm-p3", 150, 76, "#F9ED32")}
				{dot("wm-p4", 142, 44, "#e04b3f")}
				{dot("wm-p5", 186, 62, "#e04b3f")}
				<g className='wm-screen-ball'>
					<g transform='translate(62 78) scale(.085)'>
						<BallShape />
					</g>
				</g>
			</g>
		</svg>
	);
}

/** 7: the streak burns, with a ball landing for every game in it. */
export function StreakFire({ value }: { value: number }) {
	const n = num(value);
	const balls = Math.min(n, 14);
	return (
		<div className='flex flex-col items-center'>
			<div className='relative grid h-32 w-32 place-items-center'>
				<svg viewBox='0 0 60 74' className='wm-fire absolute inset-0 h-full w-full' aria-hidden='true'>
					<path d='M30 2C34 16 52 24 52 46A22 24 0 0 1 8 46C8 34 16 30 17 18 23 22 25 26 25 30 30 22 32 12 30 2Z' fill='#d94f17' />
					<path d='M31 20C33 30 45 36 45 49A15 17 0 0 1 15 49C15 41 20 38 21 31 26 34 27 37 27 40 31 35 32 28 31 20Z' fill='#8f2f0c' />
				</svg>
				<span className='relative mt-8 text-5xl font-extrabold leading-none text-white'>
					<Digits value={n} delay={200} />
				</span>
			</div>
			<div className='mt-2 flex flex-wrap justify-center gap-1' aria-hidden='true'>
				{Array.from({ length: balls }, (_, i) => (
					<svg key={i} viewBox='-50 -50 100 100' width='20' height='20' className='wm-ball-land' style={vars({ "--d": `${350 + i * 110}ms` })}>
						<BallShape />
					</svg>
				))}
			</div>
		</div>
	);
}

/** 8: the team bus sets off past the signposts while the miles tick over. */
export function RoadTrip({ miles }: { miles: number }) {
	const total = Math.round(num(miles));
	return (
		<div>
			<p className='text-center text-white/80'>
				<span className='text-5xl font-extrabold leading-none text-[#E8C547]'>
					<Digits value={total} delay={200} />
				</span>{" "}
				miles
			</p>
			<svg viewBox='0 0 300 96' className='wm-art mt-2' aria-hidden='true'>
				<path d='M0 66Q60 34 120 60T250 50T320 66V96H0Z' fill='#1d3a20' />
				<rect y='68' width='300' height='28' fill='#2b2d2a' />
				<path d='M0 82H300' stroke='#E8C547' strokeWidth='2.5' strokeDasharray='18 14' className='wm-road-line' />
				{[0.25, 0.5, 0.75].map((f, i) => (
					<g key={f} transform={`translate(${52 + i * 78} 68)`}>
						<g className='wm-sign' style={vars({ "--d": `${450 + i * 420}ms` })}>
							<path d='M0 0V-30' stroke='#aaa' strokeWidth='2.5' />
							<rect x='-21' y='-42' width='42' height='17' rx='3' fill='#1c6b3a' stroke='#fff' strokeWidth='1.2' />
							<text y='-30' fontSize='10' fontWeight='700' fill='#fff' textAnchor='middle'>
								{Math.round(total * f).toLocaleString("en-GB")}
							</text>
						</g>
					</g>
				))}
				<g className='wm-car'>
					<g transform='translate(256 74) scale(1.15)'>
						<CarShape />
					</g>
				</g>
			</svg>
		</div>
	);
}

export type FinaleStat = { label: string; value: number };

const SHORT: Record<string, string> = { Matches: "APP", Goals: "GLS", Assists: "AST", MoM: "MOM", Starts: "STA", Minutes: "MIN" };

/** 9: the season as one trading card, to share. */
export function FinaleCard({ playerName, position, period, stats }: { playerName: string; position?: string | null; period: string; stats: FinaleStat[] }) {
	return (
		<div className='wm-card' data-testid='wrapped-finale-card'>
			<div className='wm-card-art'>
				<svg viewBox='0 0 1024 1024' className='wm-card-bird' aria-hidden='true'>
					{CREST_FEATHERS.map((d, i) => (
						<path key={i} d={d} />
					))}
				</svg>
				<div className='wm-card-corner'>
					<b>{num(stats[0]?.value).toLocaleString("en-GB")}</b>
					<span>{stats[0]?.label}</span>
					{position ? <span className='wm-card-pos'>{position}</span> : null}
				</div>
				<img src='/icons/icon-96x96.png' alt='' width={34} height={34} className='absolute right-2 top-2 rounded-full' />
				<p className='wm-card-period'>{period}</p>
			</div>
			<p className='wm-card-name'>{playerName}</p>
			<div className='grid grid-cols-3 gap-x-1 gap-y-0.5 px-2 pt-2 text-center'>
				{stats.map((s) => (
					<p key={s.label} className='whitespace-nowrap font-semibold text-white'>
						<span className='wm-card-stat'>
							<b>{num(s.value).toLocaleString("en-GB")}</b> {SHORT[s.label] ?? s.label}
						</span>
					</p>
				))}
			</div>
		</div>
	);
}

/** The full-screen ending: each number fills the screen, then they all rush together into the card behind. Tap to skip. */
export function FinaleTakeover({ stats, title }: { stats: FinaleStat[]; title: string }) {
	const [over, setOver] = useState(false);
	const spots = useMemo(() => stats.map((_, i) => ({ x: (i % 2) * 2 - 1, y: Math.floor(i / 2) - 1 })), [stats]);
	if (over || typeof document === "undefined") return null;
	return createPortal(
		<div
			className='wm-takeover'
			data-testid='wrapped-finale-takeover'
			onClick={() => setOver(true)}
			onAnimationEnd={(e) => {
				if (e.animationName === "wm-tile-in") fireSparks(e.target as HTMLElement, { count: 22, speed: 520 });
				if (e.animationName === "wm-takeover-out") {
					fireConfetti({ x: window.innerWidth / 2, y: window.innerHeight * 0.4 }, { count: 170 });
					setOver(true);
				}
			}}>
			<p className='wm-takeover-title'>{title}</p>
			<span className='wm-flash' />
			{stats.map((s, i) => (
				<div key={s.label} className='wm-tile' style={vars({ "--d": `${450 + i * 260}ms`, "--x": spots[i].x, "--y": spots[i].y })}>
					<div className='wm-tile-in'>
						<b>{num(s.value).toLocaleString("en-GB")}</b>
						<span>{s.label}</span>
					</div>
				</div>
			))}
		</div>,
		document.body,
	);
}
