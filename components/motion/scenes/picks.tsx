"use client";

import type { ReactNode } from "react";
import PlayerPhoto from "@/components/ui/PlayerPhoto";
import Reveal from "@/components/motion/Reveal";
import { Burst, Crest, Face, gapFor, step, StepCount } from "@/components/motion/scenes/shared";
import { monthsUpTo, startVerdict } from "@/lib/motion/pickHelpers";

/** Calendar pages flip back to the player's best month and stop on it. */
export function MonthPages({ playKey, month, points }: { playKey: string; month: string; points: number }) {
	const months = monthsUpTo(month, 7);
	const land = 400 + (months.length - 1) * 230 + 120;
	return (
		<Reveal playKey={`pages:${playKey}`} length={land + 1200} className='sc-pages' style={step(0, { "--land": `${land}ms` })}>
			<div className='sc-pages-pad'>
				<Burst at={land} count={80} speed={640} />
				{months.map((m, i) => {
					const best = i === months.length - 1;
					return (
						<div key={i} className={`sc-page ${best ? "sc-page-best" : ""}`} style={step(i, { zIndex: months.length - i })} aria-hidden={!best}>
							<b>{best ? month : m.slice(0, 3)}</b>
							{best ? (
								<>
									<span className='sc-big sc-page-points'>{points.toLocaleString()}</span>
									<span>points</span>
								</>
							) : (
								<i />
							)}
						</div>
					);
				})}
			</div>
		</Reveal>
	);
}

/** The best week adds itself up: each thing you were given points for drops in and the score climbs. */
export function WeekBuild({ week, date, points, parts }: { week: number | string | null; date: string | null; points: number; parts: { label: string; points: number; count?: number }[] }) {
	const start = 450;
	const gap = gapFor(parts.length, 360, 2600);
	const end = start + Math.max(0, parts.length - 1) * gap;
	const running = [0, ...parts.map((_, i) => parts.slice(0, i + 1).reduce((n, p) => n + p.points, 0))];
	return (
		<Reveal playKey={`week:${week}:${date}:${points}`} length={end + 1300} className='sc-week' style={step(0, { "--gap": `${gap}ms`, "--start": `${start}ms`, "--end": `${end}ms` })} data-testid='week-build'>
			<p className='text-center text-xs text-white md:text-sm'>
				{week != null ? <span className='font-semibold'>Week {week}</span> : null}
				{date ? <span className='ml-2 text-white/70'>{date}</span> : null}
			</p>
			<p className='sc-week-score'>
				<StepCount className='sc-big' value={points.toLocaleString()} steps={running} start={start} gap={gap} />
				<span>points</span>
				<Burst at={end + 80} count={90} speed={640} />
			</p>
			<ul>
				{parts.map((p, i) => (
					<li key={p.label} style={step(i)} data-down={p.points < 0 || undefined}>
						<span>{p.label}</span>
						<i>{p.count ? p.count.toLocaleString() : ""}</i>
						<b>{p.points > 0 ? `+${p.points}` : p.points}</b>
					</li>
				))}
			</ul>
		</Reveal>
	);
}

/** The fourth official's board: win rates when starting and from the bench, then what starting is worth. */
export function StartBoard({ playKey, starts, subs, startRate, winStart, winBench }: { playKey: string; starts: number; subs: number; startRate: number; winStart: number; winBench: number }) {
	const { headline, text } = startVerdict(starts, subs, winStart, winBench);
	const sides = [
		{ name: "Start", colour: "#48c95f", games: starts, win: winStart },
		{ name: "Bench", colour: "#ff5a5f", games: subs, win: winBench },
	];
	return (
		<Reveal playKey={`board:${playKey}`} length={2600} className='sc-fourth' data-testid='starting-impact-grid'>
			<div className='sc-fourth-up'>
				<i />
				<div className='sc-fourth-face'>
					{sides.map((s) => (
						<div key={s.name} style={{ color: s.colour }}>
							{s.games > 0 ? (
								<b className='sc-big'>
									<StepCount value={String(Math.round(s.win))} steps={[0, 17, 38, 52, Math.round(s.win)]} start={820} gap={130} />
									<small>%</small>
								</b>
							) : (
								<b className='sc-big'>-</b>
							)}
							<span>{s.name}</span>
						</div>
					))}
				</div>
			</div>
			<p className='sc-fourth-caption'>Win rate</p>
			<div className='sc-fourth-text'>
				{headline ? <b className='sc-big'>{headline}</b> : null}
				<span>{text}</span>
				<small>
					{starts} {starts === 1 ? "start" : "starts"} ({startRate.toFixed(1)}%), {subs || "none"} from the bench
				</small>
			</div>
		</Reveal>
	);
}

/** The star man on the front of the match programme. Sized by its own width, so it fits wherever it is put. */
export function StarCover({ playKey, name, points, onOpen }: { playKey: string; name: string; points: number; onOpen: () => void }) {
	return (
		<Reveal playKey={`cover:${playKey}`} length={2600} className='sc-cover'>
			<button type='button' className='sc-cover-page' onClick={onOpen}>
				<b className='sc-cover-title'>STAR MAN</b>
				<span className='sc-cover-green'>
					<span className='sc-cover-crest'>
						<Crest size={230} color='#24a04f' />
					</span>
					<span className='sc-cover-photo'>
						<svg viewBox='0 0 40 40' aria-hidden='true'>
							<path d='M5 40c0-9 6-13 15-13s15 4 15 13Z' fill='#f9ed32' />
							<circle cx='20' cy='17' r='8.5' fill='#0d1f12' />
						</svg>
						<span className='sc-cover-real'>
							<PlayerPhoto playerName={name} size={220} />
						</span>
					</span>
				</span>
				<span className='sc-cover-name'>{name}</span>
				<span className='sc-cover-points'>
					<b>{points}</b>
					<small>points</small>
				</span>
			</button>
		</Reveal>
	);
}

/** Pitch markings, drawn in chalk over plain grass. Same shapes and view box as TOTWBackground.svg. */
export function ChalkLines() {
	const lines = [
		"M49 1790 L541 118 L1892 118 L2371 1790",
		"M1681.6 117.5 L1721.5 335.5 L719.4 335.5 L754.8 117.5 Z",
		"M1464.3 117.5 L1474 204.2 L956.2 204.2 L964.3 117.5 Z",
		"M1011.5 336.5 C1142.5 415.8 1279.8 415.8 1423.3 336.5",
		"M235.5 1167.9 L2194.5 1167.9",
		"M980.1 1175.5 a235.7 199.5 0 1 0 471.4 0 a235.7 199.5 0 1 0 -471.4 0",
	];
	return (
		<svg className='sc-chalk' viewBox='0 0 2232 1790' preserveAspectRatio='xMidYMin slice' aria-hidden='true'>
			<g transform='translate(-101.5)'>
				{lines.map((d, i) => (
					<path key={i} d={d} pathLength={1} style={step(i)} />
				))}
				<ellipse cx='1213.4' cy='265' rx='11' ry='6' />
				<ellipse cx='1216' cy='1168' rx='26' ry='23' />
			</g>
		</svg>
	);
}

/** One award: a silver plate with the winner's name engraved on it. */
export function AwardPlate({ index, award, first, children }: { index: number; award: string; first: string | null; children: ReactNode }) {
	return (
		<tr role='row' className='sc-plate' style={step(Math.min(index, 7))}>
			<td role='cell' className='sc-plate-award'>
				<Face name={first} size={74} ring='#55605a' />
				<span>{award}</span>
			</td>
			<td role='cell' className='sc-plate-name'>
				<span>{children}</span>
				{index < 8 ? <EngraveSparks at={350 + index * 600} /> : null}
			</td>
		</tr>
	);
}

function EngraveSparks({ at }: { at: number }) {
	return (
		<>
			{Array.from({ length: 6 }, (_, j) => (
				<span key={j} className='sc-plate-spark' style={{ left: `${j * 18 + 5}%` }}>
					<Burst at={at + j * 110} count={7} speed={230} />
				</span>
			))}
		</>
	);
}

const PEEKS: Record<string, ReactNode> = {
	home: (
		<>
			<i style={{ height: 12, border: "1.5px solid #f9ed32", background: "none" }} />
			<i style={{ background: "#f9ed32" }} />
			<i />
			<i />
		</>
	),
	stats: (
		<span className='sc-peek-bars'>
			{[14, 30, 22, 42, 34].map((h) => (
				<i key={h} style={{ height: h }} />
			))}
		</span>
	),
	totw: (
		<span className='sc-peek-pitch'>
			{Array.from({ length: 9 }, (_, i) => (
				<i key={i} />
			))}
		</span>
	),
	"club-info": (
		<>
			<i />
			<i />
			<i />
			<i />
		</>
	),
};

/** A small picture of the screen, peeking up from the bottom of its row in Settings. */
export function ScreenPeek({ id, index }: { id: string; index: number }) {
	return (
		<span className='sc-peek' style={step(index)} aria-hidden='true'>
			{PEEKS[id]}
		</span>
	);
}
