"use client";

import { useRef } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import { BallShape } from "@/components/motion/Ball";
import { CountUp, step, WhilePlaying } from "@/components/motion/scenes/shared";
import { fireSparks } from "@/lib/motion/particles";
import { conversion } from "@/lib/motion/statFocus";

const ORANGE = "#e0813a";
const YELLOW = "#f9ed32";
const FIRST = 450;
const ACT = 1200;

type Kick = {
	key: "scored" | "missed" | "saved" | "conceded";
	n: number;
	colour: string;
	/** Where the ball ends up, and where it goes from there. */
	to: [number, number];
	then?: [number, number];
	/** Where the keeper throws themselves: sideways, and how far over. */
	dive: [number, number];
	badge: [number, number];
	caption: string;
};

export type PenaltyNumbers = { scored: number; missed: number; saved: number; conceded: number; shootoutScored: number; shootoutMissed: number; shootoutSaved: number };

function kicksOf(p: PenaltyNumbers): Kick[] {
	const all: Kick[] = [
		{ key: "scored", n: p.scored, colour: "#1c8841", to: [78, 62], dive: [66, 62], badge: [78, 88], caption: "From the spot" },
		{ key: "missed", n: p.missed, colour: "#b4383d", to: [290, 24], then: [350, 120], dive: [-60, -55], badge: [244, 88], caption: "From the spot" },
		{ key: "saved", n: p.saved, colour: "#2c6fb8", to: [206, 88], then: [150, 236], dive: [44, 32], badge: [160, 88], caption: "In goal" },
	];
	const kicks = all.filter((k) => k.n > 0);
	if (kicks.length > 0 || p.conceded === 0) return kicks;
	// Nothing taken or faced, only given away: the ball is just put on the spot.
	return [{ key: "conceded", n: p.conceded, colour: "#b8720f", to: [160, 172], dive: [0, 0], badge: [160, 110], caption: "Given away" }];
}

function Keeper({ colour }: { colour: string }) {
	return (
		<g className='sc-pen-keeper' style={{ color: colour }}>
			<path d='M27 30 8 6M47 30 66 6' stroke='currentColor' strokeWidth='11' strokeLinecap='round' />
			<circle cx='7' cy='4' r='8' fill='#fff' />
			<circle cx='67' cy='4' r='8' fill='#fff' />
			<path d='M29 60 24 87M45 60 50 87' stroke='#0d1f12' strokeWidth='11' strokeLinecap='round' />
			<rect x='22' y='24' width='30' height='40' rx='9' fill='currentColor' />
			<circle cx='37' cy='12' r='10' fill='#e8b894' />
			<path d='M27 11a10 10 0 0 1 20 0c-5-4-14-5-20 0z' fill='#2a1c14' />
		</g>
	);
}

function Stage({ kicks, resting }: { kicks: Kick[]; resting: string }) {
	const root = useRef<SVGSVGElement>(null);
	const inGoal = kicks.findIndex((k) => k.key === "saved");
	const last = inGoal >= 0 ? YELLOW : ORANGE;
	useOnReveal(() => {
		const svg = root.current;
		const keeper = svg?.querySelector<SVGGElement>(".sc-pen-keeper");
		if (!svg || !keeper) return;
		const runs: Animation[] = [];
		const timers: ReturnType<typeof setTimeout>[] = [];
		kicks.forEach((k, i) => {
			const at = FIRST + i * ACT;
			const [x, turn] = k.dive;
			runs.push(
				keeper.animate([{ transform: "none", easing: "ease-out" }, { transform: `translateX(${x}px) rotate(${turn}deg)`, offset: 0.4 }, { transform: `translateX(${x}px) rotate(${turn}deg)`, offset: 0.72 }, { transform: "none" }], {
					duration: 1000,
					delay: at + 60,
				}),
			);
			timers.push(
				setTimeout(() => {
					const r = svg.getBoundingClientRect();
					const view = svg.closest(".overflow-y-auto")?.getBoundingClientRect();
					const size = r.width / 320;
					const y = r.top + k.to[1] * size;
					if (k.key !== "missed" && (!view || (y > view.top && y < view.bottom))) fireSparks({ x: r.left + k.to[0] * size, y }, { count: k.key === "scored" ? 60 : 36, speed: 460 });
				}, at + 400),
			);
		});
		// The other side's keeper until it is the player's turn to go in goal.
		if (inGoal > 0) runs.push(keeper.animate([{ color: ORANGE }, { color: ORANGE }], { duration: FIRST + inGoal * ACT - 60 }));
		return () => {
			runs.forEach((r) => r.cancel());
			timers.forEach(clearTimeout);
		};
	});
	return (
		<svg ref={root} viewBox='0 0 320 222' className='sc-pen-stage' aria-hidden='true'>
			<rect width='320' height='222' fill='#0c2314' />
			{Array.from({ length: 4 }, (_, i) => (
				<rect key={i} x={i * 80} y='150' width='80' height='72' fill={i % 2 ? "#177034" : "#1a7a3a"} />
			))}
			<g stroke='rgba(255,255,255,.26)'>
				{Array.from({ length: 17 }, (_, i) => (
					<path key={i} d={`M${43 + i * 14.6} 28V152`} />
				))}
				{Array.from({ length: 9 }, (_, i) => (
					<path key={i} d={`M28 ${41 + i * 13}H292`} />
				))}
			</g>
			<path d='M28 152V28H292V152' fill='none' stroke='#fff' strokeWidth='7' strokeLinejoin='round' />
			<g transform='translate(123 62)'>
				<Keeper colour={last} />
			</g>
			<WhilePlaying>
				{kicks.map((k, i) => {
					const at = FIRST + i * ACT;
					const [x, y] = k.to;
					const [tx, ty] = k.then ?? k.to;
					return (
						<g key={k.key}>
							<g className={k.key === "conceded" ? "sc-pen-ball sc-pen-placed" : "sc-pen-ball"} style={step(i, { "--at": `${at}ms`, "--x": `${x}px`, "--y": `${y}px`, "--mx": `${(160 + x) / 2}px`, "--my": `${(240 + y) / 2 - 24}px`, "--tx": `${tx}px`, "--ty": `${ty}px` })}>
								<g transform='scale(.35)'>
									<BallShape />
								</g>
							</g>
							<text x={k.badge[0]} y={k.badge[1]} textAnchor='middle' className='sc-pen-badge' style={step(i, { stroke: k.colour, "--at": `${at + 420}ms`, "--out": `${FIRST + kicks.length * ACT - 120}ms` })}>
								{k.n}
							</text>
							{i === 0 || kicks[i - 1].caption !== k.caption ? (
								<text x='160' y='205' textAnchor='middle' className='sc-pen-caption sc-pen-caption-act' style={step(i, { "--at": `${at - 200}ms`, "--hold": `${kicks.filter((o) => o.caption === k.caption).length * ACT}ms` })}>
									{k.caption}
								</text>
							) : null}
						</g>
					);
				})}
			</WhilePlaying>
			<text x='160' y='205' textAnchor='middle' className='sc-pen-caption sc-after'>
				{resting}
			</text>
		</svg>
	);
}

function Shootouts({ p, at }: { p: PenaltyNumbers; at: number }) {
	const games = conversion(p.scored, p.missed);
	const outs = conversion(p.shootoutScored, p.shootoutMissed);
	const bars = [
		{ name: "In games", value: games, colour: "#cfd8d1" },
		{ name: "In shootouts", value: outs, colour: YELLOW },
	].filter((b): b is { name: string; value: number; colour: string } => b.value != null);
	const gap = games != null && outs != null ? outs - games : null;
	return (
		<div className='sc-pen-outs sc-after' style={step(0, { "--at": `${at}ms` })}>
			<div className='flex flex-wrap items-baseline justify-between gap-x-3'>
				<b className='text-sm'>Shootouts</b>
				<span className='text-xs'>
					<b className='text-green-300'>{p.shootoutScored}</b> scored <b className='ml-1.5 text-red-300'>{p.shootoutMissed}</b> missed <b className='ml-1.5 text-sky-300'>{p.shootoutSaved}</b> saved
				</span>
			</div>
			{outs != null
				? bars.map((b, i) => (
						<div key={b.name} className='mt-2 flex items-center gap-2 text-xs'>
							<span className='w-20'>{b.name}</span>
							<span className='h-[18px] flex-1 overflow-hidden rounded-full bg-white/10'>
								<span className='sc-pen-bar' style={step(i, { "--at": `${at + 250}ms`, width: `${b.value}%`, background: b.colour })} />
							</span>
							<b className='w-10 text-right text-sm tabular-nums'>{b.value}%</b>
						</div>
					))
				: null}
			{gap != null ? (
				<p className='sc-pen-gap' style={step(0, { "--at": `${at + 1000}ms` })}>
					{gap === 0 ? (
						"The same rate in games and shootouts"
					) : (
						<>
							<b>
								{gap > 0 ? "+" : ""}
								{gap}%
							</b>{" "}
							{gap > 0 ? "better in shootouts" : "in shootouts"}
						</>
					)}
				</p>
			) : null}
		</div>
	);
}

/** Each kind of penalty is played out against a keeper, then the numbers settle underneath and shootouts are set against normal games. */
export function KeeperDives(p: PenaltyNumbers) {
	const kicks = kicksOf(p);
	const end = FIRST + kicks.length * ACT;
	const taken = p.scored + p.missed;
	const hasShootouts = p.shootoutScored + p.shootoutMissed + p.shootoutSaved > 0;
	const resting = taken > 0 ? `${p.scored} of ${taken} scored in games` : p.saved > 0 ? `${p.saved} saved in games` : p.conceded > 0 ? `${p.conceded} given away` : "Shootouts only";
	const tiles = [
		["Scored", p.scored, "#2ea457"],
		["Missed", p.missed, "#e5484d"],
		["Saved", p.saved, "#4c9be8"],
		["Conceded", p.conceded, "#f0a030"],
	] as const;
	return (
		<Reveal playKey={`penalties:${Object.values(p).join("/")}`} length={end + 2300} className='sc-pen' style={step(0, { "--at": `${end}ms` })} data-testid='penalty-scene'>
			<Stage kicks={kicks} resting={resting} />
			<div className='sc-pen-tiles'>
				{tiles.map(([label, n, colour], i) => (
					<div key={label} className='sc-after' style={step(i, { "--at": `${end + i * 90}ms`, borderColor: colour })}>
						<CountUp value={n} at={end + 80 + i * 90} length={600} />
						<small>{label}</small>
					</div>
				))}
			</div>
			{hasShootouts ? <Shootouts p={p} at={end + 550} /> : null}
		</Reveal>
	);
}
