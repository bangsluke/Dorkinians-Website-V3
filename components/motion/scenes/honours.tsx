"use client";

import { useRef } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import { FloatingTooltipTrigger } from "@/components/ui/Tooltip";
import { CountUp, Face, step } from "@/components/motion/scenes/shared";
import { fireSparks } from "@/lib/motion/particles";

/* ---------- Achievements: medals drop ---------- */

const METAL = ["#f3d35a", "#dfe5e8", "#e0a066"];

/** A medal swings down for each achievement and catches the light. One that has not been won yet stays grey. */
export function MedalsDrop({ playKey, medals }: { playKey: string; medals: { label: string; count: number }[] }) {
	return (
		<Reveal playKey={`medals:${playKey}`} length={3600} className='sc-medals' data-testid='achievement-medals'>
			{medals.map((m, i) => (
				<div key={m.label} className='sc-medal' style={step(i)}>
					<div className='sc-medal-swing'>
						<svg width='50' height='78' viewBox='0 0 50 78' aria-hidden='true'>
							<path d='M2 0H18L33 74H17ZM48 0H32L17 74H33Z' fill={m.count > 0 ? "#1c8841" : "#4a524d"} />
							<path d='M7 0H11L26 74H22ZM43 0H39L24 74H28Z' fill={m.count > 0 ? "#f9ed32" : "#7b857e"} />
						</svg>
						<span className='sc-medal-disc' style={{ background: `radial-gradient(circle at 34% 28%, #fff, ${m.count > 0 ? METAL[i % 3] : "#8b948e"} 42%)` }}>
							<CountUp value={m.count} at={650 + i * 180} length={600} />
							{m.count > 0 ? <i className='sc-shine' style={step(i, { "--at": `${2000 + i * 120}ms` })} /> : null}
						</span>
					</div>
					<small>{m.label}</small>
				</div>
			))}
		</Reveal>
	);
}

/* ---------- Club captains: the huddle ---------- */

/** The captains run in, huddle in the middle of the pitch, then break to their teams. */
function Huddle() {
	const ref = useRef<HTMLSpanElement>(null);
	useOnReveal(() => {
		const pitch = ref.current?.parentElement;
		if (!pitch) return;
		const box = pitch.getBoundingClientRect();
		const faces = Array.from(pitch.querySelectorAll<HTMLElement>(".sc-huddle-face"));
		const cx = box.left + box.width / 2;
		const cy = box.top + Math.min(box.height / 2, 200);
		const ring = faces.length < 2 ? 0 : Math.min(92, Math.max(44, faces.length * 8.5));
		const runs = faces.map((f, i) => {
			const r = f.getBoundingClientRect();
			const turn = -Math.PI / 2 + (i / faces.length) * Math.PI * 2;
			const go = (far: number): string => `translate(${cx + Math.cos(turn) * far - r.left - r.width / 2}px, ${cy + Math.sin(turn) * far - r.top - r.height / 2}px)`;
			const total = 2350 + i * 70;
			const at = (ms: number): number => ms / total;
			return f.animate(
				[
					{ transform: go(330), easing: "cubic-bezier(.2,.8,.2,1)" },
					{ transform: go(ring), offset: at(750), easing: "ease-in-out" },
					{ transform: `${go(ring)} scale(.9)`, offset: at(950), easing: "ease-in-out" },
					{ transform: go(ring), offset: at(1150), easing: "ease-in-out" },
					{ transform: `${go(ring)} scale(.9)`, offset: at(1350), easing: "ease-in-out" },
					{ transform: go(ring), offset: at(1650 + i * 70), easing: "cubic-bezier(.3,1.4,.5,1)" },
					{ transform: "none" },
				],
				{ duration: total, fill: "backwards" },
			);
		});
		return () => runs.forEach((r) => r.cancel());
	});
	return <span ref={ref} hidden />;
}

export function CaptainHuddle({ playKey, teams, onPick }: { playKey: string; teams: { team: string; captains: string[] }[]; onPick: (name: string) => void }) {
	return (
		<Reveal playKey={`huddle:${playKey}`} length={3400} className='sc-huddle' data-testid='captain-huddle'>
			<Huddle />
			{teams.map((t, i) => (
				<div key={t.team} className='sc-huddle-row'>
					<span className='sc-huddle-faces'>
						{t.captains.map((name) => (
							<Face key={name} name={name} size={t.captains.length > 2 ? 42 : 52} className='sc-huddle-face' />
						))}
					</span>
					<div className='sc-after min-w-0' style={step(i, { "--at": `${1900 + i * 70}ms` })}>
						<div className='flex flex-wrap gap-x-3 gap-y-1'>
							{t.captains.map((name) => (
								<button key={name} type='button' onClick={() => onPick(name)} className='text-left text-base font-bold leading-tight text-white underline decoration-white/40 underline-offset-2 hover:text-dorkinians-yellow'>
									{name}
								</button>
							))}
						</div>
						<small>{t.team}</small>
					</div>
				</div>
			))}
		</Reveal>
	);
}

/* ---------- Longest streaks: a flame runs along the line ---------- */

type Streak = { category: string; label: string; playerName: string; value: number; startDate?: string | null; endDate?: string | null };

/** Burns along a line, counting each game, and stops where the run stops. Sits inside a Reveal. */
function StreakFuse({ label, name, value, most, note, index }: { label: string; name: string; value: number; most: number; note: string; index: number }) {
	const flame = useRef<HTMLSpanElement>(null);
	const share = most > 0 ? value / most : 0;
	const at = 300 + index * 260;
	const length = 450 + share * 950;
	useOnReveal(() => {
		const timers = Array.from({ length: Math.floor(length / 130) }, (_, i) =>
			setTimeout(() => {
				const el = flame.current;
				const y = el?.getBoundingClientRect().top ?? 0;
				const view = el?.closest(".overflow-y-auto")?.getBoundingClientRect();
				if (el && (!view || (y > view.top && y < view.bottom - 30))) fireSparks(el, { count: 3, speed: 150 });
			}, at + i * 130),
		);
		return () => timers.forEach(clearTimeout);
	});
	return (
		<div className='sc-fuse' style={step(index, { "--w": `${(share * 100).toFixed(1)}%`, "--at": `${at}ms`, "--for": `${length}ms` })}>
			<div className='flex items-baseline justify-between gap-3 text-sm'>
				<span className='text-white/80'>{label}</span>
				<b className='truncate text-dorkinians-yellow'>{name}</b>
			</div>
			<div className='sc-fuse-line' aria-hidden='true'>
				<i />
				<span ref={flame}>
					<svg viewBox='0 0 60 74' className='mo-fire'>
						<path d='M30 2C34 16 54 25 54 47A24 25 0 0 1 6 47C6 34 15 30 16 18 23 22 25 26 25 30 30 22 32 12 30 2Z' fill='#e2571c' />
						<path d='M31 18C33 28 48 35 48 50A18 19 0 0 1 12 50C12 41 18 37 19 29 25 33 27 36 27 40 31 35 32 27 31 18Z' fill='#f9ed32' />
					</svg>
					<b className={value > 99 ? "text-[11px]" : "text-sm"}>
						<CountUp value={value} at={at} length={length} />
					</b>
				</span>
			</div>
			<span className='text-xs text-white/70'>
				<span className='sr-only'>{value} </span>in a row{note}
			</span>
		</div>
	);
}

/** A list of longest runs, one fuse each, against the longest in the list. Hover or focus one for its dates. */
export function StreakFuses({ playKey, rows, run, tips, tip, range }: { playKey: string; rows: Streak[]; run: string; tips: Record<string, string>; tip: string; range: (start: any, end: any) => string }) {
	const most = Math.max(...rows.map((r) => r.value), 1);
	return (
		<Reveal playKey={playKey} length={300 + rows.length * 260 + 1700} className='sc-fuses mb-3'>
			{rows.map((row, i) => (
				<FloatingTooltipTrigger
					key={row.category}
					className='cursor-help rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow/80'
					tooltip={
						<>
							<p className='text-white/95 leading-snug'>{tips[row.category] ?? tip}</p>
							<div className='mt-2 pt-2 border-t border-white/20 space-y-1 text-white/90'>
								<p>Player: {row.playerName}</p>
								<p>
									{run}: {row.value} in a row
								</p>
								<p>Date range: {range(row.startDate, row.endDate) || "-"}</p>
							</div>
						</>
					}>
					<StreakFuse index={i} label={row.label} name={row.playerName} value={row.value} most={most} note={range(row.startDate, row.endDate)} />
				</FloatingTooltipTrigger>
			))}
		</Reveal>
	);
}
