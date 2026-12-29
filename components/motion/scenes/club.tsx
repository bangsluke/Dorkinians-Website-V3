"use client";

import { useRef, type CSSProperties } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { Burst, Crest, Face, gapFor, ordinal, percent, step } from "@/components/motion/scenes/shared";
import { overtake } from "@/lib/motion/rankClimb";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";

/** Where the eleven stand for a shape such as "4-3-3", keeper last, on a 110 by 106 pitch attacking upwards. */
export function formationDots(shape: string): { x: number; y: number }[] {
	const lines = shape.split("-").map(Number);
	if (lines.length < 2 || lines.some((n) => !(n > 0))) return [];
	const dots = lines.flatMap((n, line) => {
		const y = 70 - (line * 46) / (lines.length - 1);
		return Array.from({ length: n }, (_, i) => ({ x: 55 + (i - (n - 1) / 2) * Math.min(24, 88 / n), y }));
	});
	return [...dots, { x: 55, y: 92 }];
}

export function FormationDots({ formations }: { formations: { formation: string; games: number; winPercentage: number }[] }) {
	return (
		<Reveal playKey={`formations:${formations.map((f) => f.formation + f.games).join("/")}`} length={3000} className='sc-shapes'>
			{formations.map((f, card) => (
				<div key={f.formation} className='sc-shape'>
					<svg viewBox='0 0 110 106' aria-hidden='true'>
						{[0, 1, 2, 3, 4].map((i) => (
							<rect key={i} y={i * 21.2} width='110' height='21.2' fill={i % 2 ? "#1f8843" : "#1b7a3c"} />
						))}
						<path d='M30 0V14H80V0M0 84H110' fill='none' stroke='rgba(255,255,255,.45)' />
						{formationDots(f.formation).map((d, i, all) => (
							<circle key={i} className='sc-shape-dot' style={step(all.length - 1 - i, { "--from": `${55 - d.x}px ${100 - d.y}px`, "--at": `${card * 260}ms` })} cx={d.x} cy={d.y} r='4.4' fill='#f9ed32' stroke='#0c2314' strokeWidth='1.4' />
						))}
					</svg>
					<div className='sc-shape-foot'>
						<b className='sc-big'>{f.formation}</b>
						<span>
							<b className='text-dorkinians-yellow text-sm'>
								<RollingNumber value={f.games} index={card * 5} />
							</b>{" "}
							{f.games === 1 ? "game" : "games"}
							<br />
							{Number(f.winPercentage).toFixed(1)}% won
						</span>
					</div>
				</div>
			))}
		</Reveal>
	);
}

const HEAD_COLOURS = ["#ffffff", "#f9ed32", "#5cc9a7", "#48c95f", "#e8c547", "#7fb6ff"];
const PER_LINE = 18;

/** How many players one figure stands for, so the biggest row fits on two lines. */
export function playersPerFigure(most: number): number {
	return [1, 2, 5, 10, 20, 25, 50, 100].find((n) => most / n <= PER_LINE * 2) ?? Math.ceil(most / (PER_LINE * 2));
}

/** The unique-players table as a line-up of little people. */
export function HeadCount({ rows, playKey }: { rows: { label: string; count: number; color?: string }[]; playKey: string }) {
	const shown = rows.filter((r) => r.count > 0);
	const each = playersPerFigure(Math.max(...shown.map((r) => r.count), 1));
	return (
		<Reveal playKey={`heads:${playKey}:${shown.map((r) => r.count).join("/")}`} length={3200} className='sc-heads'>
			<ul>
				{shown.map((r, i) => (
					<li key={r.label} style={{ color: r.color ?? HEAD_COLOURS[i % HEAD_COLOURS.length] }}>
						<p>
							<span className='text-white'>{r.label}</span>
							<b>
								<RollingNumber value={r.count.toLocaleString()} index={i * 3} />
							</b>
						</p>
						<div aria-hidden='true'>
							{Array.from({ length: Math.max(1, Math.round(r.count / each)) }, (_, k) => (
								<i key={k} style={{ "--d": `${i * 130 + k * 22}ms` } as CSSProperties} />
							))}
						</div>
					</li>
				))}
			</ul>
			{each > 1 ? <p className='mt-2 text-xs text-white/60'>One figure is {each} players</p> : null}
		</Reveal>
	);
}

/** The labels the unique-players API uses, shared by the Team and Club pages. */
export function uniquePlayerRows(total: number, s: any): { label: string; count: number; color?: string }[] {
	return [
		{ label: "Players used", count: total },
		{ label: "Players Who Scored", count: s.playersWhoScored },
		{ label: "Players Who Assisted", count: s.playersWhoAssisted },
		{ label: "Players With MoM", count: s.playersWithMoM },
		{ label: "Players With Clean Sheets", count: s.playersWithCleanSheets },
		{ label: "Players With Saves", count: s.playersWithSaves },
		{ label: "Players Who Scored Penalties", count: s.playersWhoScoredPenalties },
		{ label: "Players Who Saved Penalties", count: s.playersWhoSavedPenalties },
		{ label: "Players Who Conceded Penalties", count: s.playersWhoConcededPenalties, color: "#c3ccc6" },
		{ label: "Players With Own Goals", count: s.playersWithOwnGoals, color: "#c3ccc6" },
		{ label: "Players With Yellow Cards", count: s.playersWithYellowCards, color: "#f9ed32" },
		{ label: "Players With Red Cards", count: s.playersWithRedCards, color: "#ef4444" },
	].map((r) => ({ ...r, count: Number(r.count) || 0 }));
}

/** Moves the row marked data-me up from the foot of the table it sits in. */
function RowClimb() {
	const ref = useRef<HTMLSpanElement>(null);
	useOnReveal(() => {
		const rows = Array.from(ref.current?.parentElement?.querySelectorAll<HTMLElement>("tbody tr") ?? []);
		const at = rows.findIndex((r) => r.hasAttribute("data-me"));
		if (at >= 0) overtake(rows, at, rows.length - 1 - at, { delay: 250, length: 1250 });
	});
	return <span ref={ref} hidden />;
}

/** Wraps a league table: the team climbs to where it finished and the place is stamped on. */
export function FinishStamp({ position, playKey, title, children }: { position: number; playKey: string; title: React.ReactNode; children: React.ReactNode }) {
	const champions = position === 1;
	return (
		<Reveal playKey={`finish:${playKey}`} length={2600} className='sc-finish'>
			<div className='relative mb-3 min-h-[92px] pr-24'>
				{title}
				<p className='sc-big text-2xl text-dorkinians-yellow leading-tight'>{champions ? "Champions" : `Finished ${ordinal(position)}`}</p>
				<span className='sc-stamp' aria-hidden='true'>
					{ordinal(position)}
					<Burst at={1650} count={champions ? 80 : 40} />
					{champions ? <Burst at={1700} count={90} confetti /> : null}
				</span>
			</div>
			<RowClimb />
			{children}
		</Reveal>
	);
}

/** FinishStamp once the device has the release and the team is in the table; otherwise just the table. */
export function MaybeFinishStamp({ on, position, ...rest }: { on: boolean; position: number | undefined; playKey: string; title: React.ReactNode; children: React.ReactNode }) {
	return on && position ? <FinishStamp position={position} {...rest} /> : <>{rest.children}</>;
}

export type SeasonFinish = { season: string; division: string; position: number; teams: number };

function ClimbLine({ finishes }: { finishes: SeasonFinish[] }) {
	const root = useRef<SVGSVGElement>(null);
	const low = Math.max(8, ...finishes.map((f) => f.position));
	const W = 320;
	const H = 236;
	const x = (i: number): number => 46 + (finishes.length > 1 ? (i * (W - 78)) / (finishes.length - 1) : (W - 78) / 2);
	const y = (p: number): number => 26 + ((p - 1) * (H - 62)) / (low - 1);
	const points = finishes.map((f, i) => ({ x: x(i), y: y(f.position) }));
	const last = points[points.length - 1];
	const titles = finishes.map((f, i) => ({ ...f, i })).filter((f) => f.position === 1);
	useOnReveal(() => {
		const svg = root.current;
		const crest = svg?.querySelector<SVGGElement>(".sc-climb-crest");
		const line = svg?.querySelector<SVGPathElement>(".sc-climb-line");
		if (!svg || !crest?.animate || !line?.animate || points.length < 2) return;
		const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
		const total = lengths.reduce((a, b) => a + b, 0);
		let sum = 0;
		const at = [0, ...lengths.map((l) => (sum += l) / total)];
		const duration = Math.min(2200, 500 + points.length * 260);
		const timing = { duration, delay: 200, fill: "backwards" as const, easing: "linear" };
		const moves = [
			crest.animate(points.map((p, i) => ({ transform: `translate(${p.x}px, ${p.y}px)`, offset: Math.min(1, at[i]) })), timing),
			line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], timing),
			...Array.from(svg.querySelectorAll<SVGElement>(".sc-climb-dot")).map((d, i) => d.animate([{ scale: 0 }, { scale: 1.5 }, { scale: 1 }], { duration: 320, delay: 200 + duration * at[i], fill: "backwards", easing: "ease-out" })),
		];
		const timers = titles.map((t) =>
			setTimeout(() => {
				const dot = svg.querySelectorAll(".sc-climb-dot")[t.i];
				fireConfetti(dot, { count: 55 });
				fireSparks(dot, { count: 30 });
			}, 200 + duration * at[t.i]),
		);
		return () => {
			timers.forEach(clearTimeout);
			moves.forEach((m) => m.cancel());
		};
	});
	return (
		<svg ref={root} viewBox={`0 0 ${W} ${H}`} className='sc-climb block w-full overflow-visible' role='img' aria-label={finishes.map((f) => `${f.season}: ${ordinal(f.position)} in ${f.division || "the league"}`).join(", ")}>
			<rect x='34' y={y(1) - 9} width={W - 40} height='18' rx='4' fill='rgba(249,237,50,.2)' />
			{Array.from({ length: low }, (_, i) => (
				<g key={i}>
					<path d={`M34 ${y(i + 1)}H${W - 6}`} stroke='rgba(255,255,255,.12)' />
					<text x='22' y={y(i + 1) + 4} textAnchor='middle' className={i === 0 ? "sc-climb-first" : ""}>
						{i + 1}
					</text>
				</g>
			))}
			<path className='sc-climb-line' pathLength='1' strokeDasharray='1' d={`M${points.map((p) => `${p.x} ${p.y}`).join("L")}`} fill='none' stroke='#f9ed32' strokeWidth='3.5' strokeLinejoin='round' strokeLinecap='round' />
			{finishes.map((f, i) => (
				<g key={f.season}>
					<circle className='sc-climb-dot' cx={x(i)} cy={y(f.position)} r={f.position === 1 ? 7 : 4} fill={f.position === 1 ? "#f9ed32" : "#fff"} stroke='#0c2314' strokeWidth='1.5' />
					{/* Every other season once they would run into each other, always with the latest */}
					{finishes.length < 7 || (finishes.length - 1 - i) % 2 === 0 ? (
						<text x={x(i)} y={H - 4} textAnchor='middle'>
							{f.season.slice(2)}
						</text>
					) : null}
				</g>
			))}
			<g className='sc-climb-crest' style={{ transform: `translate(${last.x}px, ${last.y}px)` }}>
				<circle r='17' fill='#0c2314' stroke='#f9ed32' strokeWidth='1.5' />
				<g transform='translate(-14 -14)'>
					<Crest size={28} />
				</g>
			</g>
		</svg>
	);
}

/** Every season's finishing place on one line, with the crest riding along it. */
export function SeasonClimb({ finishes, team }: { finishes: SeasonFinish[]; team: string }) {
	if (finishes.length < 2) return null;
	const titles = finishes.filter((f) => f.position === 1);
	return (
		<Reveal playKey={`climb:${team}:${finishes.length}`} length={3400} className='mt-6'>
			<h4 className='sub-title text-white font-semibold text-xs md:text-sm'>Season by season</h4>
			<p className='mb-2 text-xs text-white/60'>Where the {team} finished each year, in whichever division they were in</p>
			<ClimbLine finishes={finishes} />
			{titles.length > 0 ? (
				<p className='sc-after mt-2 text-center' style={step(0, { "--at": "2000ms" })}>
					<b className='sc-big block text-3xl leading-none text-dorkinians-yellow'>CHAMPIONS</b>
					<span className='text-sm font-semibold text-white'>{titles.map((t) => t.season).join(", ")}</span>
				</p>
			) : null}
		</Reveal>
	);
}

type Split = { label: string; games: number; wins: number; color: string };

/** Home and away meet on halfway, then each competition fills. */
export function HomeAwayMeet({ home, away, types }: { home: Split; away: Split; types: Split[] }) {
	const most = Math.max(...types.map((t) => t.games), 1);
	return (
		<Reveal playKey={`meet:${home.games}/${away.games}`} length={2400} className='sc-meet mb-5'>
			<div className='sc-meet-pitch'>
				{[home, away].map((s, i) => (
					<div key={s.label} className={i ? "sc-meet-away" : "sc-meet-home"}>
						<span>{s.label}</span>
						<b className='sc-big'>
							<RollingNumber value={s.games.toLocaleString()} index={6} />
						</b>
						<small>{((s.games > 0 ? s.wins / s.games : 0) * 100).toFixed(1)}% won</small>
					</div>
				))}
				<svg viewBox='0 0 320 160' preserveAspectRatio='none' aria-hidden='true'>
					<path d='M160 0V160' stroke='rgba(255,255,255,.7)' strokeWidth='2' />
				</svg>
				<i aria-hidden='true' />
			</div>
			<ul className='mt-4 space-y-3'>
				{types
					.filter((t) => t.games > 0)
					.map((t, i) => (
						<li key={t.label} className='text-white text-sm'>
							<p className='mb-1 flex items-baseline justify-between'>
								<span>{t.label}</span>
								<span className='text-xs text-white/70'>
									{((t.wins / t.games) * 100).toFixed(1)}% won
									<b className='ml-3 text-base text-white'>
										<RollingNumber value={t.games.toLocaleString()} index={14 + i * 4} />
									</b>
								</span>
							</p>
							<div className='sc-track'>
								<i className='sc-meet-fill' style={step(i, { width: percent(t.games, most), background: t.color })} />
							</div>
						</li>
					))}
			</ul>
		</Reveal>
	);
}

/** How long the photo takes to hop up to its own step. */
const hopTime = (steps: number): number => Math.min(2300, 350 + steps * 270);
const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

function TenureBars({ bars, mine, name }: { bars: number[]; mine: number | null; name: string }) {
	const root = useRef<HTMLDivElement>(null);
	const most = Math.max(...bars, 1);
	const height = (n: number): number => (n > 0 ? Math.max(6, (n / most) * 170) : 2);
	useOnReveal(() => {
		const face = root.current?.querySelector<HTMLElement>(".sc-steps-face");
		const cols = Array.from(root.current?.querySelectorAll<HTMLElement>(".sc-steps-col") ?? []);
		if (!face?.animate || mine == null || cols.length === 0) return;
		const wide = cols[0].offsetWidth;
		const target = height(bars[mine - 1]);
		const hops: Keyframe[] = [{ transform: `translate(${-(mine - 1) * wide}px, -260px)`, opacity: 0, easing: "ease-in" }];
		for (let s = 0; s < mine; s++) {
			const x = (s - (mine - 1)) * wide;
			const y = target - height(bars[s]);
			hops.push({ transform: `translate(${x}px, ${y}px)`, opacity: 1, easing: "ease-out" });
			if (s < mine - 1) hops.push({ transform: `translate(${x + wide / 2}px, ${Math.min(y, target - height(bars[s + 1])) - 26}px)`, opacity: 1, easing: "ease-in" });
		}
		const length = hopTime(mine);
		const run = face.animate(hops, { duration: length, delay: 750, fill: "backwards" });
		const t = setTimeout(() => fireSparks(face, { count: 45 }), 750 + length);
		return () => {
			clearTimeout(t);
			run.cancel();
		};
	});
	return (
		<div ref={root} className='sc-steps'>
			{bars.map((n, i) => (
				<div key={i} className='sc-steps-col' style={step(i)}>
					<b>{n > 0 ? n : ""}</b>
					<i className={mine === i + 1 ? "sc-steps-mine" : ""} style={step(0, { height: `${height(n)}px`, "--land": `${750 + hopTime(i + 1)}ms` })} />
					<span>{i + 1}</span>
				</div>
			))}
			{mine != null ? (
				<div className='sc-steps-face' style={{ left: `${((mine - 0.5) / bars.length) * 100}%`, bottom: height(bars[mine - 1]) + 38 }}>
					<Face name={name} size={38} />
				</div>
			) : null}
		</div>
	);
}

/** How long players stay, as steps, with the chosen player hopping up to their own. */
export function TenureSteps({ bars, mine, name }: { bars: number[]; mine: number | null; name: string }) {
	const place = mine != null && mine >= 1 && mine <= bars.length && bars[mine - 1] > 0 ? mine : null;
	const same = place != null ? bars[place - 1] : 0;
	const seasons = place != null ? `${WORDS[place] ?? place} ${place === 1 ? "season" : "seasons"}` : "";
	return (
		<Reveal playKey={`tenure:${name}:${bars.join("/")}`} length={4000}>
			<TenureBars bars={bars} mine={place} name={name} />
			<p className='mt-1 text-center text-xs text-white/70'>Seasons played</p>
			{place != null ? (
				<p className='mt-2 text-center text-sm text-white'>
					{name} is {same === 1 ? "the only player" : <>one of <b className='text-lg text-dorkinians-yellow'>{same.toLocaleString()}</b></>} with {seasons}
				</p>
			) : null}
		</Reveal>
	);
}

const ZONES = [
	["FWD", "Forwards"],
	["MID", "Midfield"],
	["DEF", "Defence"],
	["GK", "Keepers"],
] as const;

/** Where on the pitch a stat comes from. Refills when the stat changes. */
export function PitchZones({ stats }: { stats: { position: string; value: number }[] }) {
	const most = Math.max(...stats.map((s) => Number(s.value) || 0), 1);
	return (
		<Reveal playKey='club-distribution-zones' length={1900} className='sc-zones'>
			{ZONES.map(([key, label], i) => {
				const value = Number(stats.find((s) => s.position === key)?.value) || 0;
				return (
					<div key={key} style={step(i)}>
						<i style={{ transform: `scaleX(${value / most})` }} />
						<span>{label}</span>
						<b className='sc-big'>
							<RollingNumber value={Math.round(value).toLocaleString()} index={i * 4} />
						</b>
					</div>
				);
			})}
			<svg viewBox='0 0 320 392' preserveAspectRatio='none' fill='none' stroke='rgba(255,255,255,.4)' strokeWidth='1.5' aria-hidden='true'>
				<path d='M80 0V54H240V0M80 392V338H240V392M0 196H320M205 196A45 45 0 1 1 205 195.9' vectorEffect='non-scaling-stroke' />
			</svg>
		</Reveal>
	);
}

export type Pair = { player1: string; player2: string; winRate: number; matches: number };

/** Two players roll in, a link joins them and their win rate (or games together) pops out of it. */
export function PairsLink({ pairs, playKey, measure, onPick }: { pairs: Pair[]; playKey: string; measure: "bestWinRate" | "mostGames"; onPick: (name: string) => void }) {
	const gap = gapFor(pairs.length, 330, 2400);
	const NameButton = ({ name }: { name: string }) => (
		<button type='button' onClick={() => onPick(name)} className='text-[#E8C547] text-xs md:text-sm font-medium hover:underline'>
			{name}
		</button>
	);
	return (
		<Reveal key={playKey} playKey={`pairs:${playKey}:${pairs[0]?.player1}`} length={gap * pairs.length + 1500}>
			<ul className='space-y-2' style={step(0, { "--gap": `${gap}ms` })}>
				{pairs.map((p, i) => (
					<li key={`${p.player1}|${p.player2}`} className='sc-pair' style={step(i)}>
						<span className='absolute left-3 top-2 text-xs text-white/50'>{i + 1}.</span>
						<div className='sc-pair-link'>
							<Face name={p.player1} size={44} className='sc-pair-a' />
							<i aria-hidden='true' />
							<b>
								{measure === "bestWinRate" ? `${Math.round(p.winRate * 10) / 10}%` : `${Math.round(p.matches)}`}{i < 4 ? <Burst at={i * gap + 780} count={24} speed={320} /> : null}
							</b>
							<Face name={p.player2} size={44} className='sc-pair-b' />
						</div>
						<p className='mt-1 text-center text-xs md:text-sm text-white'>
							<NameButton name={p.player1} /> and <NameButton name={p.player2} />, {measure === "bestWinRate" ? `${Math.round(p.matches)} games` : `${Math.round(p.winRate * 10) / 10}% win rate`}
						</p>
					</li>
				))}
			</ul>
		</Reveal>
	);
}
