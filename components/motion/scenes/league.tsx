"use client";

import { pensSentence, pensText } from "@/lib/utils/shootout";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PlayIcon } from "@heroicons/react/24/solid";
import Reveal from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { Burst, gapFor, step, StepCount } from "@/components/motion/scenes/shared";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";
import { useMotionOn } from "@/lib/motion/preference";
import { RESULT_COLOURS } from "@/lib/motion/resultColours";
import { useEncore } from "@/lib/motion/useEncore";

export type SeasonGame = { fixtureId?: string; opposition?: string; result: string; status?: string | null; dorkiniansGoals: number; conceded: number; compType?: string };

/** W, D or L however the result was written down; null for games without one. */
export function outcomeOf(result: string | null | undefined): "W" | "D" | "L" | null {
	const first = (result ?? "").trim().charAt(0).toUpperCase();
	return first === "W" || first === "D" || first === "L" ? first : null;
}

/** The longest stretch without losing. */
export function bestUnbeaten(games: Pick<SeasonGame, "result">[]): number {
	let best = 0;
	let run = 0;
	for (const g of games) {
		const o = outcomeOf(g.result);
		run = o === "W" || o === "D" ? run + 1 : 0;
		best = Math.max(best, run);
	}
	return best;
}

/* ---------- A latest result as a TV score graphic ---------- */

export function BroadcastScore({ team, opposition, ours, theirs, result, status, scorers, playKey }: { team: string; opposition: string; ours: number; theirs: number; result: string; status?: string | null; scorers: string; playKey: string }) {
	const outcome = outcomeOf(result) ?? (ours > theirs ? "W" : ours < theirs ? "L" : "D");
	const word = pensSentence({ result: outcome, ours, theirs, status }).toUpperCase() || { W: "WIN", D: "DRAW", L: "LOSS" }[outcome];
	return (
		<Reveal playKey={`broadcast:${playKey}`} length={2600} className='sc-tv'>
			<p className='sc-tv-chip' style={{ background: RESULT_COLOURS[outcome], color: outcome === "L" ? "#fff" : undefined }}>
				{word}
			</p>
			<div className='sc-tv-bar sc-tv-us'>
				<span className='sc-big'>DORKINIANS {team}</span>
				<b className='sc-big'>{ours}</b>
				<span className='sc-shine' style={step(0, { "--at": "1.5s" })} />
				{outcome === "W" ? <Burst at={1250} count={60} /> : null}
			</div>
			<div className='sc-tv-bar sc-tv-them'>
				<span className='sc-big'>{opposition.toUpperCase()}</span>
				<b className='sc-big'>{theirs}</b>
			</div>
			<p className='sc-tv-foot'>{scorers || "\u00a0"}</p>
		</Reveal>
	);
}

/* ---------- A season of results, each one a tile ---------- */

export function SeasonTiles({ games, playKey, onPick }: { games: SeasonGame[]; playKey: string; onPick: (fixtureId: string) => void }) {
	const played = games.flatMap((g) => {
		const o = outcomeOf(g.result);
		return o ? [{ ...g, o }] : [];
	});
	if (played.length === 0) return null;
	const gap = gapFor(played.length, 110, 2200);
	const run = bestUnbeaten(played);
	const tally = (o: "W" | "D" | "L") => {
		const steps = played.reduce<number[]>((all, g) => [...all, all[all.length - 1] + (g.o === o ? 1 : 0)], [0]);
		return { value: steps[steps.length - 1], steps };
	};
	return (
		<Reveal playKey={`tiles:${playKey}`} length={gap * played.length + 1100} className='mb-6' style={step(0, { "--gap": `${gap}ms` })}>
			<div className='sc-dominoes'>
				{played.map((g, i) => {
					const pens = pensText({ result: g.result, ours: g.dorkiniansGoals, theirs: g.conceded, status: g.status });
					return (
					<button
						key={g.fixtureId || i}
						type='button'
						data-o={g.o}
						style={step(i, { background: RESULT_COLOURS[g.o] })}
						aria-label={`${{ W: "Won", D: "Drew", L: "Lost" }[g.o]} ${g.dorkiniansGoals}-${g.conceded}${pens ? `, ${pens},` : ""} against ${g.opposition || "unknown"}, show this game`}
						onClick={() => g.fixtureId && onPick(g.fixtureId)}>
						<b>{g.o}</b>
						{g.dorkiniansGoals}-{g.conceded}
						{pens ? <small>pens</small> : null}
					</button>
					);
				})}
			</div>
			<div className='mt-4 grid grid-cols-3 gap-2 text-center text-white'>
				{(["W", "D", "L"] as const).map((o) => {
					const t = tally(o);
					return (
						<div key={o} className='border-t-4 pt-2' style={{ borderColor: RESULT_COLOURS[o] }}>
							<StepCount className='sc-big text-5xl leading-none' value={String(t.value)} steps={t.steps} start={150} gap={gap} />
							<p className='mt-1 text-sm'>{{ W: "Won", D: "Drawn", L: "Lost" }[o]}</p>
						</div>
					);
				})}
			</div>
			{run > 1 ? (
				<p className='sc-after mt-3 text-center text-white' style={step(0, { "--at": `${gap * played.length + 200}ms` })}>
					Best run: <b className='text-dorkinians-yellow'>{run} unbeaten</b>
				</p>
			) : null}
		</Reveal>
	);
}

/* ---------- Season replay ---------- */

export type ReplayRow = { position: number; team: string; points: number };
export type ReplayFrame = { points: number; order: number[] };

/**
 * Where our points put us in the final table after each league game. Only our own results are held game by
 * game, so everybody else stays on their finishing total. The last frame is always the real final table.
 */
export function seasonFrames(table: ReplayRow[], us: number, games: Pick<SeasonGame, "result" | "compType">[]): ReplayFrame[] {
	const results = games.filter((g) => (g.compType ?? "League").toLowerCase() === "league").flatMap((g) => outcomeOf(g.result) ?? []);
	const others = table.map((_, i) => i).filter((i) => i !== us);
	let points = 0;
	const frames = results.map((o) => {
		points += o === "W" ? 3 : o === "D" ? 1 : 0;
		const above = others.filter((i) => table[i].points >= points).length;
		return { points, order: [...others.slice(0, above), us, ...others.slice(above)] };
	});
	if (frames.length > 0) frames[frames.length - 1] = { points: table[us].points, order: table.map((_, i) => i) };
	return frames;
}

const ROW = 40;

export function SeasonReplay({ table, us, teamKey, season }: { table: ReplayRow[]; us: number; teamKey: string; season: string }) {
	const motionOn = useMotionOn();
	const [games, setGames] = useState<SeasonGame[] | null>(null);
	const [state, setState] = useState<"off" | "loading" | "failed" | "on">("off");
	const [game, setGame] = useState(0);
	const [run, setRun] = useState(0);
	const mine = useRef<HTMLLIElement>(null);
	const frames = useMemo(() => (games ? seasonFrames(table, us, games) : []), [games, table, us]);
	const last = frames.length - 1;
	const playing = state === "on" && last > 0;
	const finished = playing && game >= last;
	const champions = us === 0;

	useEffect(() => {
		if (!playing) return;
		const each = Math.max(190, Math.min(420, 6500 / last));
		const timer = setInterval(() => {
			setGame((g) => {
				if (g + 1 >= last) clearInterval(timer);
				return Math.min(last, g + 1);
			});
		}, each);
		return () => clearInterval(timer);
	}, [playing, last, run]);

	useEffect(() => {
		if (!finished) return;
		const t = setTimeout(() => {
			if (us < 3) fireSparks(mine.current, { count: 70, speed: 560 });
			if (champions) fireConfetti(mine.current, { count: 110, speed: 620 });
		}, 420);
		return () => clearTimeout(t);
	}, [finished, champions, us]);

	if (!motionOn || us < 0) return null;

	const start = async (): Promise<void> => {
		setGame(0);
		setRun((r) => r + 1);
		if (games) return setState("on");
		setState("loading");
		try {
			const res = await fetch(`/api/league-fixtures?team=${encodeURIComponent(teamKey)}&season=${encodeURIComponent(season)}`);
			if (!res.ok) throw new Error(String(res.status));
			const data = (await res.json()) as { fixtures?: SeasonGame[] };
			setGames(data.fixtures ?? []);
			setState("on");
		} catch {
			setState("failed");
		}
	};

	const frame = frames[Math.min(game, last)];
	return (
		<div className='mt-4'>
			<div className='text-center'>
				<button
					type='button'
					onClick={() => void start()}
					disabled={state === "loading"}
					data-testid={`season-replay-${teamKey}`}
					className='inline-flex min-h-[44px] items-center gap-2 rounded-full bg-dorkinians-yellow px-5 text-sm font-bold text-black disabled:opacity-60'>
					<PlayIcon className='h-4 w-4' aria-hidden='true' />
					{state === "loading" ? "Loading..." : state === "on" ? "Replay again" : "Replay the season"}
				</button>
			</div>
			{state === "failed" ? <p className='mt-2 text-center text-sm text-white/80'>Could not load the games. Please try again.</p> : null}
			{state === "on" && last < 1 ? <p className='mt-2 text-center text-sm text-white/80'>There are no game by game results for this season.</p> : null}
			{playing && frame ? (
				<div className='sc-replay' onClick={() => setGame(last)}>
					<div className='flex items-center justify-between'>
						<b className='sc-big text-xl text-dorkinians-yellow'>{season.replace("-", "/")} SEASON</b>
						<span className='rounded-full bg-dorkinians-yellow px-3 py-0.5 text-xs font-bold tabular-nums text-black'>Game {Math.min(game, last) + 1}</span>
					</div>
					<div className='sc-replay-bar'>
						<i style={{ scale: `${(game + 1) / (last + 1)} 1` }} />
					</div>
					<ol style={{ height: table.length * ROW }} data-finished={finished || undefined}>
						{table.map((row, i) => {
							const place = frame.order.indexOf(i);
							return (
								<li key={row.team} ref={i === us ? mine : undefined} className={i === us ? "sc-replay-us" : undefined} style={{ transform: `translateY(${place * ROW}px)`, height: ROW - 3 }}>
									<b>{place + 1}</b>
									<span>{row.team}</span>
									<b>{i === us ? frame.points : row.points}</b>
								</li>
							);
						})}
						{finished && champions ? <li className='sc-replay-champions sc-big'>CHAMPIONS</li> : null}
					</ol>
					<p className='mt-2 text-center text-xs text-white/70'>Our points game by game, against where everyone else finished.</p>
				</div>
			) : null}
		</div>
	);
}

/** What the last column of a league table is showing: points, and now and then points per game and win rate. */
const VIEWS = ["Pts", "PPG", "Win %"] as const;
const TableView = createContext(0);

export function lastColumn(view: number, row: { points: number; won: number; played: number }): string | number {
	if (view === 0) return row.points;
	if (row.played <= 0) return "-";
	return view === 1 ? (row.points / row.played).toFixed(2) : `${Math.round((row.won / row.played) * 100)}%`;
}

export function LastColumnHead() {
	const view = useContext(TableView);
	return (
		<span key={view} className={`sc-turn ${view > 0 ? "sc-turned" : ""}`}>
			{VIEWS[view]}
		</span>
	);
}

export function LastColumnCell({ row, index }: { row: { points: number; won: number; played: number }; index: number }) {
	const view = useContext(TableView);
	return (
		<span key={view} className='sc-turn' style={step(index)}>
			{view === 0 ? <RollingNumber value={row.points} index={index * 2} /> : lastColumn(view, row)}
		</span>
	);
}

/** A league table whose rows are dealt in from alternate sides, bottom first. Its last column turns over now and then. */
export function DealtTable({ playKey, className, children }: { playKey: string; className?: string; children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const [view, setView] = useState(0);
	useEncore(ref, () => {
		const timers = [0, 1, 2].map((i) => setTimeout(() => setView((i + 1) % VIEWS.length), i * 2400));
		return () => {
			timers.forEach(clearTimeout);
			setView(0);
		};
	});
	return (
		<Reveal playKey={`dealt:${playKey}`} length={2600} className={`sc-dealt ${className ?? ""}`}>
			<div ref={ref} data-encore='table' data-turning={view > 0}>
				<TableView.Provider value={view}>{children}</TableView.Provider>
			</div>
		</Reveal>
	);
}
