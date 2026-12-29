"use client";

import Image from "next/image";
import { useId, useRef, type ReactNode } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import StatTiles from "@/components/motion/StatTiles";
import { BallShape } from "@/components/motion/Ball";
import { finishOn } from "@/lib/motion/statFocus";
import { fireSparks } from "@/lib/motion/particles";
import { Burst, Crest, Face, gapFor, percent, step, StepCount } from "@/components/motion/scenes/shared";

/** The kit with the total beside it. Every line of points slides in, then its number flies up into that total. */
export function FantasyReceipt({ name, entries, total }: { name: string; entries: { stat: string; points: number; value: number }[]; total: number }) {
	const gap = gapFor(entries.length, 260, 2300);
	const start = 420;
	const running = entries.reduce<number[]>((sums, e) => [...sums, sums[sums.length - 1] + e.points], [0]);
	const end = start + gap * entries.length;
	const signed = (n: number): string => `${n > 0 ? "+" : ""}${n.toLocaleString()}`;
	const shown = total.toLocaleString();
	return (
		<Reveal playKey={`fantasy:${total}:${entries.length}`} length={end + 900} className='sc-receipt mb-6' style={step(0, { "--gap": `${gap}ms` })}>
			<div className='mb-4 flex items-center justify-center gap-3 md:gap-4'>
				<Image src='/totw-images/Kit.svg' alt='' width={56} height={72} className='h-[72px] w-14 shrink-0 object-contain' />
				<div className='text-center'>
					<p className='mb-1 text-sm font-medium text-white'>{name}</p>
					{/* Wide enough for the finished total from the start, so the kit stays still while it counts. */}
					<p className='sc-receipt-total' style={{ minWidth: `${shown.length}ch` }} data-testid='fantasy-total'>
						<StepCount value={shown} steps={[...running.slice(0, -1).map((n) => Math.round(n).toLocaleString()), shown]} start={start + 250} gap={gap} />
						{entries.length > 0 && total > 0 ? <Burst at={end + 60} /> : null}
					</p>
				</div>
			</div>
			{entries.length > 0 ? (
				<>
					<h4 className='sub-title text-white font-semibold text-xs md:text-sm mb-2'>Total Points Breakdown</h4>
					<ul className='space-y-1.5'>
						{entries.map((e, i) => (
							<li key={e.stat} className='sc-row sc-receipt-row' style={step(i)}>
								<span className='min-w-0 truncate'>
									{e.stat} <span className='text-white/60'>{Math.round(e.value).toLocaleString()}</span>
								</span>
								<span className={`sc-receipt-points ${e.points < 0 ? "text-red-300" : "text-dorkinians-yellow"}`}>
									{signed(e.points)}
									<FlyingPoints>{signed(e.points)}</FlyingPoints>
								</span>
							</li>
						))}
					</ul>
				</>
			) : null}
		</Reveal>
	);
}

/** A copy of a line's points that flies to the total. How far that is depends on the screen, so it is measured as the section arrives. */
function FlyingPoints({ children }: { children: string }) {
	const ref = useRef<HTMLElement>(null);
	useOnReveal(() => {
		const el = ref.current;
		const row = el?.closest<HTMLElement>("li");
		const to = el?.closest(".sc-receipt")?.querySelector(".sc-receipt-total")?.getBoundingClientRect();
		if (!el || !row || !to) return;
		const from = el.getBoundingClientRect();
		// The line is still on its way in: count from where it will rest.
		const late = row.getBoundingClientRect().left - (row.parentElement?.getBoundingClientRect().left ?? 0);
		el.style.setProperty("--fly-x", `${Math.round(to.left + to.width / 2 - from.left - from.width / 2 + late)}px`);
		el.style.setProperty("--fly-y", `${Math.round(to.top + to.height / 2 - from.top - from.height / 2)}px`);
	});
	return (
		<i ref={ref} aria-hidden='true'>
			{children}
		</i>
	);
}

type Tile = { label: string; value: string | number };

/** A shot comes in, the shutter slams down, the ball bounces off it and the total lands on the shutter in sparks. */
export function DefenceShutter({ cleanSheets, tiles }: { cleanSheets: number; tiles: Tile[] }) {
	const shut = cleanSheets > 0;
	return (
		<>
			<Reveal playKey={`shutter:${cleanSheets}`} length={3400} className={`sc-shutter ${shut ? "" : "sc-shutter-open"}`}>
				<svg viewBox='0 0 320 208' className='block w-full' aria-hidden='true'>
					<rect width='320' height='208' fill='#0c2314' />
					<rect y='146' width='320' height='62' fill='#1a7a3a' />
					<g stroke='rgba(255,255,255,.22)'>
						{Array.from({ length: 18 }, (_, i) => (
							<path key={i} d={`M${46 + i * 13.4} 28V160M34 ${33 + i * 7.4}H286`} />
						))}
					</g>
					<svg x='34' y='28' width='252' height='132' overflow='hidden'>
						{shut ? (
							<g className='sc-shutter-door'>
								<rect width='252' height='132' fill='#25a04d' />
								<path d='M0 16H252M0 33H252M0 50H252M0 67H252M0 84H252M0 101H252M0 118H252' stroke='#135c2c' strokeWidth='3' />
								<text x='126' y='78' textAnchor='middle' className='sc-shutter-word'>
									CLEAN SHEET{cleanSheets === 1 ? "" : "S"}
								</text>
							</g>
						) : null}
					</svg>
					<path d='M34 162V28H286V162' fill='none' stroke='#fff' strokeWidth='7' strokeLinejoin='round' />
					<g className='sc-shutter-ball'>
						<g transform='scale(.27)'>
							<BallShape />
						</g>
					</g>
				</svg>
				{shut ? <Burst at={760} count={40} /> : null}
				{shut ? (
					<div className='sc-shutter-count'>
						<span>
							{cleanSheets.toLocaleString()}
							<Burst at={1900} count={110} speed={720} />
						</span>
					</div>
				) : null}
			</Reveal>
			<StatTiles playKey={`defence:${tiles.map((t) => t.value).join("/")}`} className='sc-tiles mt-3'>
				{tiles.map((t) => (
					<div key={t.label}>
						<small>{t.label}</small>
						<b>
							<RollingNumber value={t.value} />
						</b>
					</div>
				))}
			</StatTiles>
		</>
	);
}

type MinuteStat = { label: string; short: string; minutes: number };
const LAP = 2 * Math.PI * 86;

function Watch({ stats, format, finish }: { stats: MinuteStat[]; format: (n: number) => string; finish: string }) {
	const root = useRef<HTMLDivElement>(null);
	const known = finishOn(stats, finish);
	const most = Math.max(...known.map((s) => s.minutes), 1);
	const rest = known[known.length - 1];
	useOnReveal(() => {
		const el = root.current;
		const hand = el?.querySelector<SVGGElement>(".sc-watch-hand");
		const ring = el?.querySelector<SVGCircleElement>(".sc-watch-ring");
		const digits = el?.querySelector(".sc-watch-digits")?.firstChild;
		const pulse = el?.querySelector(".sc-watch-pulse");
		const label = el?.querySelector(".sc-watch-label")?.firstChild;
		const button = el?.querySelector(".sc-watch-button");
		if (!el || !hand || !ring || !digits || !label || known.length === 0) return;
		const each = Math.min(720, 4200 / known.length);
		const tiles = stats.map((s) => el.querySelector<HTMLElement>(`[data-stat="${s.short}"]`));
		tiles.forEach((t) => t?.setAttribute("data-waiting", ""));
		const show = (s: MinuteStat, k: number): void => {
			hand.style.transform = `rotate(${k * 720 * Math.max(0.35, s.minutes / most)}deg)`;
			ring.style.strokeDashoffset = String(LAP * (1 - (s.minutes / most) * k));
			digits.nodeValue = Math.round(s.minutes * k).toLocaleString();
			label.nodeValue = `per ${s.short}`;
		};
		const settle = (): void => {
			tiles.forEach((t) => t?.removeAttribute("data-waiting"));
			show(rest, 1);
			hand.style.transform = "";
			// The ring swells, not the digits: some phones leave ghosts of text that is scaled.
			pulse?.animate?.([{ opacity: 1, strokeWidth: 9 }, { opacity: 0, strokeWidth: 34 }], { duration: 600, easing: "ease-out" });
			fireSparks(el.querySelector(".sc-watch"), { count: 40, speed: 380 });
		};
		const began = performance.now() + 250;
		let at = -1;
		let raf = 0;
		const fill = (i: number): void => {
			const tile = tiles[stats.indexOf(known[i])];
			tile?.removeAttribute("data-waiting");
			tile?.animate?.([{ background: "#f9ed32" }, { background: "rgba(255,255,255,.08)" }], { duration: 500, easing: "ease-out" });
		};
		const frame = (now: number): void => {
			const t = Math.max(0, now - began);
			const i = Math.floor(t / each);
			if (i !== at) {
				if (at >= 0) fill(at);
				at = i;
				button?.animate?.([{ transform: "none" }, { transform: "translateY(6px)" }, { transform: "none" }], { duration: 180 });
			}
			if (i >= known.length) {
				settle();
				return;
			}
			const k = Math.min(1, (t % each) / (each * 0.8));
			show(known[i], 1 - Math.pow(1 - k, 3));
			raf = requestAnimationFrame(frame);
		};
		show(known[0], 0);
		raf = requestAnimationFrame(frame);
		return () => {
			cancelAnimationFrame(raf);
			settle();
		};
	});
	return (
		<div ref={root}>
			<div className='sc-watch-face'>
			<svg viewBox='0 0 240 248' className='sc-watch' aria-hidden='true'>
				<circle className='sc-watch-pulse' cx='120' cy='138' r='104' fill='none' stroke='#f9ed32' strokeWidth='9' opacity='0' />
				<rect className='sc-watch-button' x='107' y='2' width='26' height='24' rx='5' fill='#f9ed32' />
				<circle cx='120' cy='138' r='100' fill='#0e110f' stroke='#f9ed32' strokeWidth='9' />
				{Array.from({ length: 60 }, (_, i) => (
					<path key={i} d={`M120 ${i % 5 ? 48 : 48}V${i % 5 ? 53 : 60}`} stroke='#fff' strokeWidth={i % 5 ? 1 : 3} transform={`rotate(${i * 6} 120 138)`} />
				))}
				<circle className='sc-watch-ring' cx='120' cy='138' r='86' fill='none' stroke='#48c95f' strokeWidth='11' strokeDasharray={LAP} strokeDashoffset={rest ? LAP * (1 - rest.minutes / most) : LAP} transform='rotate(-90 120 138)' />
				<g className='sc-watch-hand'>
					<path d='M120 152 117 138 120 64 123 138Z' fill='#ff5a4f' />
				</g>
				<circle cx='120' cy='138' r='7' fill='#fff' />
			</svg>
			<p className='sc-watch-result' aria-hidden='true'>
				<b>
					<span className='sc-watch-digits'>{rest ? Math.round(rest.minutes).toLocaleString() : "-"}</span>
					{rest ? <i>mins</i> : null}
				</b>
				<span className='sc-watch-label'>{rest ? `per ${rest.short}` : "no minutes yet"}</span>
			</p>
			</div>
			<div className='sc-tiles sc-tiles-centre mt-3'>
				{stats.map((s) => (
					<div key={s.short} data-stat={s.short}>
						<small>{s.label}</small>
						<b>{format(s.minutes)}</b>
					</div>
				))}
			</div>
		</div>
	);
}

/** The watch times each stat in turn, drops the answer into its tile, then times the one named by `finish` again and rests on it. */
export function StopwatchMinutes({ stats, format, finish }: { stats: MinuteStat[]; format: (n: number) => string; finish: string }) {
	return (
		<Reveal playKey={`watch:${stats.map((s) => Math.round(s.minutes)).join("/")}`} length={5000}>
			<Watch stats={stats} format={format} finish={finish} />
		</Reveal>
	);
}

/** A heat map of where the games were played. */
export function PositionHeat({ gk, def, mid, fwd, appearances }: { gk: number; def: number; mid: number; fwd: number; appearances: number }) {
	const id = useId();
	const lines = [
		{ n: fwd, tag: "FWD", name: "Forward", y: 66 },
		{ n: mid, tag: "MID", name: "Midfielder", y: 162 },
		{ n: def, tag: "DEF", name: "Defender", y: 258 },
		{ n: gk, tag: "GK", name: "Goalkeeper", y: 340 },
	];
	const top = lines.reduce((a, b) => (b.n > a.n ? b : a));
	const share = appearances > 0 ? Math.round((top.n / appearances) * 100) : 0;
	return (
		<Reveal playKey={`heat:${gk}/${def}/${mid}/${fwd}`} length={2000} className='sc-heat'>
			<svg viewBox='0 0 300 380' className='sc-heat-pitch' role='img' aria-label={lines.map((l) => `${l.name}: ${l.n} games`).join(", ")}>
				<defs>
					<radialGradient id={`${id}-hot`}>
						<stop offset='0' stopColor='#ff4a2e' stopOpacity='.95' />
						<stop offset='.4' stopColor='#ffb52e' stopOpacity='.75' />
						<stop offset='.75' stopColor='#f9ed32' stopOpacity='.3' />
						<stop offset='1' stopColor='#f9ed32' stopOpacity='0' />
					</radialGradient>
					<radialGradient id={`${id}-warm`}>
						<stop offset='0' stopColor='#f9ed32' stopOpacity='.85' />
						<stop offset='1' stopColor='#f9ed32' stopOpacity='0' />
					</radialGradient>
				</defs>
				{Array.from({ length: 10 }, (_, i) => (
					<rect key={i} y={i * 38} width='300' height='38' fill={i % 2 ? "#1f8843" : "#1b7a3c"} />
				))}
				{lines.map((l, i) => {
					const k = top.n > 0 ? l.n / top.n : 0;
					return l.n > 0 ? (
						<ellipse key={l.tag} className='sc-heat-blob' style={step(i)} cx='150' cy={l.y} rx={70 + 95 * k} ry={34 + 52 * k} fill={`url(#${id}-${l === top ? "hot" : "warm"})`} opacity={0.45 + 0.55 * k} />
					) : null;
				})}
				<g fill='none' stroke='rgba(255,255,255,.75)' strokeWidth='2.5' className='sc-heat-lines'>
					{["M10 10H290V370H10Z", "M10 190H290", "M75 10V70H225V10", "M75 370V310H225V370", "M192 190A42 42 0 1 1 192 189.9"].map((d) => (
						<path key={d} d={d} pathLength='1' />
					))}
				</g>
				{lines.map((l, i) => (
					<g key={l.tag} className='sc-heat-count' style={step(i)}>
						<text x='150' y={l.y + 13} textAnchor='middle'>
							{l.n}
							<tspan dx='6' className='sc-heat-tag'>
								{l.tag}
							</tspan>
						</text>
					</g>
				))}
			</svg>
			{top.n > 0 && share > 0 ? (
				<p className='sc-after mt-3 text-center text-white text-sm' style={step(0, { "--at": "1400ms" })}>
					<b className='text-dorkinians-yellow'>{top.name}</b> in {share}% of games
				</p>
			) : null}
		</Reveal>
	);
}

/** Two columns, and the gap between them stamped on. */
export function ImpactGap({ name, without, withPlayer, delta }: { name: string; without: number; withPlayer: number; delta: number }) {
	const top = Math.max(without, withPlayer, 1);
	const h = (v: number): number => (v / top) * 168;
	const gap = h(withPlayer) - h(without);
	const round = (n: number): string => `${Math.round(n)}%`;
	return (
		<Reveal playKey={`impact:${name}:${delta}`} length={2600} className='sc-impact'>
			<div className='sc-impact-stage'>
				<div className='sc-impact-bar sc-impact-without' style={{ height: h(without) }} />
				<div className='sc-impact-bar sc-impact-with' style={{ height: h(withPlayer) }} />
				<div className='sc-impact-face' style={{ bottom: h(withPlayer) - 14 }}>
					<Face name={name} size={54} />
				</div>
				<div className='sc-impact-line' style={{ bottom: h(without) }} />
				<div className='sc-impact-bracket' style={{ bottom: h(without), height: Math.max(gap, 4) }} />
				<div className='sc-impact-delta sc-big' style={{ bottom: h(without) + 12 }}>
					+{delta}%
					<Burst at={1500} count={55} />
				</div>
			</div>
			<div className='sc-impact-labels'>
				<p>
					<b>
						<RollingNumber value={round(without)} index={4} />
					</b>
					Without you
				</p>
				<p>
					<b>
						<RollingNumber value={round(withPlayer)} index={12} />
					</b>
					With you
				</p>
			</div>
		</Reveal>
	);
}

type GameType = { label: string; games: number; wins: number; color: string };

function TypeBlock({ types }: { types: GameType[] }) {
	const shown = types.filter((t) => t.games > 0);
	return (
		<>
			<div className='sc-types-bar'>
				{shown.map((t, i) => (
					<span key={t.label} style={{ ...step(i), flexGrow: t.games, background: t.color }}>
						{t.games}
					</span>
				))}
			</div>
			<ul className='mt-3 space-y-1.5'>
				{shown.map((t, i) => (
					<li key={t.label} className='sc-row sc-types-row' style={step(i, { "--c": t.color, "--w": percent(t.wins, t.games) })}>
						<span className='flex flex-1 items-center gap-2'>
							<i className='sc-types-dot' />
							{t.label}
						</span>
						<b className='w-14 text-right'>
							<RollingNumber value={t.games} index={8 + i * 4} />
						</b>
						<span className='w-24 text-right text-xs'>
							<b className='text-base text-dorkinians-yellow'>
								<RollingNumber value={((t.wins / t.games) * 100).toFixed(1)} index={8 + i * 4} />
							</b>
							% won
						</span>
					</li>
				))}
			</ul>
		</>
	);
}

/** Three big numbers side by side. */
export function Trio({ totals, playKey }: { totals: { label: string; value: number }[]; playKey: string }) {
	return (
		<Reveal playKey={`trio:${playKey}:${totals.map((t) => t.value).join("/")}`} className='sc-trio'>
			{totals.map((t, i) => (
				<p key={t.label} className='sc-pop' style={step(i)}>
					<b className='sc-big'>
						<RollingNumber value={t.value} index={i * 3} />
					</b>
					{t.label}
				</p>
			))}
		</Reveal>
	);
}

/** Every game drops into its competition, then the rest of the numbers. */
export function GameTypes({ types, places, totals }: { types: GameType[]; places: GameType[]; totals: { label: string; value: number }[] }) {
	return (
		<>
			<Reveal playKey={`types:${types.map((t) => t.games).join("/")}`} length={2200} className='sc-types mb-4'>
				<TypeBlock types={types} />
			</Reveal>
			<Reveal playKey={`places:${places.map((t) => t.games).join("/")}`} length={2200} className='sc-types mb-4'>
				<TypeBlock types={places} />
			</Reveal>
			<Trio playKey='player-types' totals={totals} />
		</>
	);
}

function Fan({ count, red }: { count: number; red?: boolean }) {
	const cards = Math.min(count, 8);
	return (
		<div className='sc-fan' aria-hidden='true'>
			{Array.from({ length: cards }, (_, i) => {
				const from = (i - (cards - 1) / 2) * Math.min(8, 30 / cards);
				return <i key={i} className={red ? "sc-card-red" : ""} style={step(i + (red ? 8 : 0), { "--turn": `${from}deg`, "--x": `${(i - (cards - 1) / 2) * Math.min(11, 56 / cards)}px` })} />;
			})}
		</div>
	);
}

/** Cards dealt on to the table. No sparks: these are not a celebration. */
export function CardsDealt({ yellow, red, appearances }: { yellow: number; red: number; appearances: number }) {
	const all = yellow + red;
	const every = all > 0 && appearances > 0 ? appearances / all : 0;
	return (
		<Reveal playKey={`cards:${yellow}/${red}`} length={2200} className='sc-cards'>
			<div className='grid grid-cols-2'>
				{[
					{ n: yellow, label: yellow === 1 ? "Yellow card" : "Yellow cards", red: false },
					{ n: red, label: red === 1 ? "Red card" : "Red cards", red: true },
				].map((c) => (
					<div key={c.label} className='text-center text-white text-xs md:text-sm'>
						<Fan count={c.n} red={c.red} />
						<b className={`sc-big text-4xl ${c.red ? "text-red-500" : "text-dorkinians-yellow"}`}>
							<RollingNumber value={c.n} index={c.red ? 14 : 4} />
						</b>
						<p className='mt-1'>{c.label}</p>
					</div>
				))}
			</div>
			{every >= 1 ? (
				<p className='sc-after sc-row mt-4 !justify-center gap-1' style={step(0, { "--at": "1300ms" })}>
					One card every <b className='text-dorkinians-yellow text-lg'>{every.toFixed(1)}</b> games
				</p>
			) : null}
		</Reveal>
	);
}

export type HonourLine = { season: string; text: string };

/** Newest first, whichever way the season is written. */
export function honoursOf(captaincies: { season: string; team: string }[], awards: { season: string; awardName: string }[]): HonourLine[] {
	return [...captaincies.map((c) => ({ season: c.season, text: `${c.team} Captain` })), ...awards.map((a) => ({ season: a.season, text: a.awardName }))].sort((a, b) => b.season.localeCompare(a.season));
}

/** Captaincies and awards on the clubhouse board, engraved line by line. */
export function HonoursBoard({ lines, summary }: { lines: HonourLine[]; summary: ReactNode }) {
	const gap = gapFor(lines.length, 260, 2200);
	return (
		<Reveal playKey={`honours:${lines.map((l) => l.season + l.text).join("|")}`} length={gap * lines.length + 1700} className='sc-board' style={step(0, { "--gap": `${gap}ms` })}>
			<Crest size={56} color='#e8c547' className='mx-auto' />
			<p className='sc-board-summary'>{summary}</p>
			<ul>
				{lines.map((l, i) => (
					<li key={`${l.season}-${l.text}-${i}`} style={step(i)}>
						<span>{l.season}</span>
						<span className='text-right'>{l.text}</span>
						{i < 8 ? <Burst at={420 + i * gap} count={10} speed={170} /> : null}
					</li>
				))}
			</ul>
			<i className='sc-shine' aria-hidden='true' style={step(0, { "--at": `${500 + gap * lines.length}ms` })} />
		</Reveal>
	);
}
