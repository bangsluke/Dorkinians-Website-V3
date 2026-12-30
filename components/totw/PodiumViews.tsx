"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/20/solid";
import Reveal from "@/components/motion/Reveal";
import Unfold from "@/components/motion/Unfold";
import { Burst, Face, step } from "@/components/motion/scenes/shared";
import { backOfCard, MonthCards, PointsBar } from "@/components/motion/scenes/week";
import Bone from "@/components/skeletons/Bone";
import { PodiumSketch, PointsSketch } from "@/components/skeletons/Sketches";
import Segments from "@/components/ui/Segments";
import { appConfig } from "@/config-and-release/config";
import { UmamiEvents } from "@/lib/analytics/events";
import { useRankClimb } from "@/lib/motion/rankClimb";
import { useFoldedRows } from "@/lib/motion/unfold";
import { getCurrentSeasonFromStorage } from "@/lib/services/currentSeasonService";
import { useNavigationStore } from "@/lib/stores/navigation";
import { POINTS_WORTH, pointsBySource, type MatchDetailForFTP, type PointsLine } from "@/lib/utils/fantasyPoints";
import { cachedFetch, generatePageCacheKey } from "@/lib/utils/pageCache";
import { trackEvent } from "@/lib/utils/trackEvent";

type Ranked = { rank: number; playerName: string; score: number | null };
type Game = MatchDetailForFTP & { team?: string; date?: string; matchSummary?: string | null; opposition?: string | null; result?: string | null };

/** Reads one of the Players of the Month lists. What was there before stays until the next one has arrived, so its cards can be dealt again. */
function usePom<T>(path: string | null): { value: T | null; waiting: boolean; failed: boolean } {
	const getCachedPageData = useNavigationStore((s) => s.getCachedPageData);
	const setCachedPageData = useNavigationStore((s) => s.setCachedPageData);
	const [got, setGot] = useState<{ path: string; value: T | null } | null>(null);
	useEffect(() => {
		if (!path) return;
		let gone = false;
		const answer = (value: T | null): void => {
			if (!gone) setGot({ path, value });
		};
		cachedFetch<T>(`/api/players-of-month/${path}`, { cacheKey: generatePageCacheKey("totw", "players-of-month", path, {}), getCachedPageData, setCachedPageData }).then(answer, () => answer(null));
		return () => {
			gone = true;
		};
	}, [path, getCachedPageData, setCachedPageData]);
	const here = path != null && got?.path === path;
	return { value: got?.value ?? null, waiting: path != null && !here, failed: here && got?.value == null };
}
const query = (parts: Record<string, string>): string => new URLSearchParams(parts).toString();

/** "2026-12-05" or "05/12/2026" as "5 Dec". */
export function shortDay(date: string | null | undefined): string {
	const d = date ?? "";
	const uk = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(d);
	const day = uk ? new Date(Number(uk[3]) % 100 + 2000, Number(uk[2]) - 1, Number(uk[1])) : new Date(d.length === 10 ? `${d}T00:00:00` : d);
	return Number.isNaN(day.getTime()) ? d : day.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** The score on its own: some are written with the result in front. */
const scoreOf = (game: Game): string => (game.matchSummary ?? "").trim().replace(/^[WDL]\s+/i, "").replace(/\s*\(.*$/, "");
/** "4-3 pens" for a game that a shootout settled. */
const pensOf = (game: Game): string => /\((.*pens)\)/.exec(game.matchSummary ?? "")?.[1] ?? "";

/** Where the points came from, topped up with one line if the scores were settled by hand and do not quite add up. */
export function linesFor(games: readonly MatchDetailForFTP[], total: number): PointsLine[] {
	const lines = pointsBySource(games);
	const over = total - lines.reduce((sum, l) => sum + l.points, 0);
	return over === 0 || games.length === 0 ? lines : [...lines, { stat: "Other", count: 0, points: over, working: "Brings it to the official score" }];
}

/** What each thing is worth, folded away until someone wants it. */
function Worth() {
	const [open, setOpen] = useState(false);
	const cell = (n: number): string => (n === 0 ? "-" : String(n));
	return (
		<>
			<button type='button' className='pk-link -ml-3' aria-expanded={open} onClick={() => setOpen((o) => !o)} data-testid='pom-worth'>
				{open ? "Hide what everything is worth" : "What is everything worth?"}
			</button>
			<Unfold open={open}>
				<table className='pk-worth'>
					<thead>
						<tr>
							<th scope='col'>Points for</th>
							<th scope='col'>GK, DEF</th>
							<th scope='col'>MID</th>
							<th scope='col'>FWD</th>
						</tr>
					</thead>
					<tbody>
						{POINTS_WORTH.map((w) => (
							<tr key={w.what}>
								<td>{w.what}</td>
								<td>{cell(w.back)}</td>
								<td>{cell(w.mid)}</td>
								<td>{cell(w.front)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</Unfold>
		</>
	);
}

type When = { season: string; month?: string };
type Points = { games: Game[]; lines: PointsLine[]; waiting: boolean };

/** Someone's games and where their points came from. While `stale`, their last ones stay up and nothing new is asked for. */
function usePoints(who: Ranked | undefined, when: When, stale = false): Points {
	const { value, waiting } = usePom<{ matchDetails?: Game[] }>(who && !stale ? `player-stats?${query({ ...when, playerName: who.playerName })}` : null);
	const games = value?.matchDetails ?? [];
	return { games, lines: linesFor(games, Math.round(who?.score ?? 0)), waiting };
}

/** Whoever is chosen, and the sum that makes their score. */
function PointsBreakdown({ who, points, title }: { who: Ranked; points: Points; title: string }) {
	return (
		<section className='pk-break' aria-live='polite' data-testid='pom-breakdown'>
			<h3>Points Breakdown</h3>
			<p>
				{who.playerName}, {title}
			</p>
			<Breakdown key={`${who.playerName}:${title}`} points={points} playKey={`${who.playerName}:${title}`} />
			<Worth />
		</section>
	);
}

function Breakdown({ points: { games, lines, waiting }, playKey }: { points: Points; playKey: string }) {
	const [allGames, setAllGames] = useState(false);
	if (waiting) return <PointsSketch />;
	if (games.length === 0) return <p className='pk-hint'>No breakdown for this one yet.</p>;
	const list = (
		<ul className='pk-games'>
			<li className='mo-game mo-game-head'>
				<span />
				<span>Game</span>
				<span>Score</span>
				<span>Points</span>
			</li>
			{games.map((g, i) => {
				const points = pointsBySource([g]).reduce((sum, l) => sum + l.points, 0);
				const result = (g.result ?? "").trim().toUpperCase().slice(0, 1);
				return (
					<li key={i} className='mo-game'>
						<i className={`res-${result || "D"}`}>{result || "-"}</i>
						<span className='mo-game-who'>
							{g.opposition || "Details to follow"}
							<small>
								<span>{g.team}</span>
								<span>{shortDay(g.date)}</span>
								{pensOf(g) ? <span>{pensOf(g)}</span> : null}
							</small>
						</span>
						<span>{scoreOf(g) || "-"}</span>
						<b>{points}</b>
					</li>
				);
			})}
		</ul>
	);
	return (
		<>
			<PointsBar lines={lines} playKey={playKey} />
			{games.length <= 5 ? (
				list
			) : (
				<>
					<button type='button' className='pk-link mt-2' aria-expanded={allGames} onClick={() => setAllGames((a) => !a)}>
						{allGames ? "Hide the games" : `See all ${games.length} games`}
					</button>
					<Unfold open={allGames}>{list}</Unfold>
				</>
			)}
		</>
	);
}

/** One of the rows further down, opened. */
function RowBreakdown({ who, when }: { who: Ranked; when: When }) {
	return <Breakdown points={usePoints(who, when)} playKey={`${who.playerName}:${when.month ?? ""} ${when.season}`} />;
}

/** How long a bar is next to the winner's, as a percentage. */
export const barFor = (score: number | null, best: number | null): number => (best && best > 0 ? Math.min(100, Math.max(0, ((score ?? 0) / best) * 100)) : 0);

/** Everyone who is not on a card, down to tenth, then whoever is chosen with the players either side of them. */
export function rowsToShow(rankings: readonly Ranked[], from: number, me: string | null, everyone: boolean): (Ranked | null)[] {
	if (everyone) return rankings.slice(from);
	const top = rankings.slice(from, Math.max(from, 10));
	const at = me ? rankings.findIndex((r) => r.playerName === me) : -1;
	if (at < 10) return top;
	const near = rankings.slice(Math.max(10, at - 1), at + 2);
	return [...top, ...(at - 1 > 10 ? [null] : []), ...near];
}

function Ranks({ rankings, from, when, watch }: { rankings: Ranked[]; from: number; when: When; watch: string }) {
	const me = useNavigationStore((s) => s.selectedPlayer);
	const [open, setOpen] = useState<string | null>(null);
	const [everyone, setEveryone] = useState(false);
	const best = rankings[0]?.score ?? null;
	const list = useRef<HTMLUListElement>(null);
	const rows = rowsToShow(rankings, from, me, everyone);
	useFoldedRows(list, everyone);
	useRankClimb(list, me ? `${me}:${watch}` : null, rows.find((r) => r?.playerName === me)?.rank ?? null);
	if (rows.length === 0) return null;
	const hidden = rankings.length > rowsToShow(rankings, from, me, false).filter(Boolean).length + from;
	return (
		<>
			<h3 className='pk-how mt-7'>{from > 0 ? "The rest" : "Ranking"}</h3>
			{from > 0 && barFor(1, best) > 0 ? <p className='pk-against'>Each bar is measured against the winner&apos;s {Math.round(best ?? 0).toLocaleString("en-GB")}</p> : null}
			<Reveal playKey={`ranks:${watch}`} length={1000}>
				<ul ref={list} className='pk-ranks' data-testid='pom-ranks'>
					{rows.map((r, i) =>
						r === null ? (
							<li key='gap' className='pk-gap' aria-hidden='true'>
								...
							</li>
						) : (
							<li key={r.playerName} data-rank-row={r.playerName === me ? "me" : ""} style={step(Math.min(i, 9))}>
								<button
									type='button'
									aria-expanded={open === r.playerName}
									onClick={() => {
										if (open !== r.playerName) trackEvent(UmamiEvents.PlayersOfMonthRowExpanded, { playerName: r.playerName, season: when.season, month: when.month ?? "", totwSubPage: "players-of-month" });
										setOpen(open === r.playerName ? null : r.playerName);
									}}>
									<i style={{ width: `${barFor(r.score, best)}%` }} aria-hidden='true' />
									<span>{r.rank}</span>
									<span>{r.playerName}</span>
									<b>{r.score == null ? "-" : Math.round(r.score)}</b>
									<ChevronDownIcon aria-hidden='true' />
								</button>
								<Unfold open={open === r.playerName}>
									<div>
										<RowBreakdown who={r} when={when} />
									</div>
								</Unfold>
							</li>
						),
					)}
				</ul>
			</Reveal>
			{hidden ? (
				<button type='button' className='house-btn mt-3' onClick={() => setEveryone((e) => !e)} data-testid='pom-everyone'>
					{everyone ? "Show fewer" : `Show all ${rankings.length} players`}
				</button>
			) : null}
		</>
	);
}

/** A name with an arrow either side. Tapping the name opens the phone's own list, to go a long way in one go. */
function Stepper({ label, before, after, back, on, value, onPick, children, testId }: { label: string; before: string; after: string; back: (() => void) | null; on: (() => void) | null; value: string; onPick: (value: string) => void; children: ReactNode; testId: string }) {
	return (
		<div className='pk-step'>
			<button type='button' aria-label={before} disabled={!back} onClick={() => back?.()}>
				<ChevronLeftIcon />
			</button>
			<label>
				<span data-testid={testId}>{label}</span>
				<ChevronDownIcon aria-hidden='true' />
				<select aria-label={`${label}. Choose another`} value={value} onChange={(e) => onPick(e.target.value)}>
					{children}
				</select>
			</label>
			<button type='button' aria-label={after} disabled={!on} onClick={() => on?.()}>
				<ChevronRightIcon />
			</button>
		</div>
	);
}

/** The back of a card: what made the score, in a few squares. */
function CardBack({ points: { games, lines, waiting } }: { points: Points }) {
	if (waiting) return <Bone height={60} width={96} />;
	if (games.length === 0) return <small>No breakdown for this one yet.</small>;
	return backOfCard(lines).map(({ label, points }) => (
		<span key={label}>
			<b>{points}</b>
			{label}
		</span>
	));
}

/** The top three on cards, and the points of whoever was turned over last. */
function TopThree({ rankings, when, title, stale }: { rankings: Ranked[]; when: When; title: string; stale: boolean }) {
	const [at, setAt] = useState(0);
	const [turned, setTurned] = useState<number | null>(null);
	const [dealt, setDealt] = useState(title);
	// Another month starts with every card face up, on its winner.
	if (!stale && dealt !== title) {
		setDealt(title);
		setAt(0);
		setTurned(null);
	}
	const top = rankings.slice(0, 3);
	const who = top[at] ?? top[0];
	const enough = top.length === 3;
	const points = usePoints(enough ? who : undefined, when, stale);
	if (!who) return <p className='py-8 text-center text-white'>No rankings available for {title} yet.</p>;
	if (!enough) return null;
	const turn = (place: number): void => {
		setAt(place);
		setTurned(turned === place ? null : place);
	};
	return (
		<>
			<MonthCards top={top} turned={turned} onTurn={turn} back={<CardBack points={points} />} />
			<PointsBreakdown who={who} points={points} title={title} />
		</>
	);
}

function Champion({ best, season, stale }: { best: Ranked | undefined; season: string; stale: boolean }) {
	const points = usePoints(best, { season }, stale);
	if (!best) return <p className='py-8 text-center text-white'>No rankings available for {season}.</p>;
	return (
		<>
			<Reveal playKey={`champion:${season}`} length={1500} className='pk-champion' data-testid='pom-champion'>
				<span className='pk-champion-face'>
					<Face name={best.playerName} size={104} />
					<Burst at={450} count={36} speed={420} />
				</span>
				<h2>{best.playerName}</h2>
				<p>
					<b>{Math.round(best.score ?? 0).toLocaleString("en-GB")}</b> points, the most in {season}
				</p>
			</Reveal>
			<PointsBreakdown who={best} points={points} title={season} />
		</>
	);
}

const VIEWS = ["Month", "Season", "Past"] as const;

/** Players of the Month: one list, and three ways to look at it. */
export default function PodiumViews() {
	const me = useNavigationStore((s) => s.selectedPlayer);
	const [view, setView] = useState<(typeof VIEWS)[number]>("Month");
	const { value: known, failed: noSeasons } = usePom<{ seasons?: string[] }>("seasons");
	const seasons = [...(known?.seasons ?? [])].sort().reverse();
	const stored = getCurrentSeasonFromStorage();
	const current = stored && seasons.includes(stored) ? stored : seasons[0];
	const past = seasons.filter((s) => current && s < current);

	/** Null until someone goes to another month: the latest one is shown. "first" is the start of a season just stepped into. */
	const [picked, setPicked] = useState<{ season: string; month: string | "first" | null } | null>(null);
	const [pastPicked, setPastPicked] = useState<string | null>(null);
	const monthSeason = picked?.season ?? current;
	const pastSeason = pastPicked ?? past[0];
	const monthsPath = monthSeason ? `months?${query({ season: monthSeason })}` : null;
	const { value: monthList, waiting: monthsWaiting } = usePom<{ months?: string[] }>(monthsPath);
	const months = monthsWaiting ? [] : (monthList?.months ?? []);
	const month = picked?.month === "first" ? months[0] : picked?.month && months.includes(picked.month) ? picked.month : months[months.length - 1];

	const season = view === "Month" ? monthSeason : view === "Season" ? current : pastSeason;
	const when = view === "Month" ? { season: season ?? "", month: month ?? "" } : { season: season ?? "" };
	const path = !season ? null : view === "Month" ? (month ? `month-rankings?${query({ season, month })}` : null) : `season-rankings?${query({ season })}`;
	const { value, waiting, failed } = usePom<{ rankings?: Ranked[] }>(path);
	const rankings = value?.rankings ?? [];
	const title = view === "Month" ? `${month ?? ""} ${season ?? ""}`.trim() : (season ?? "");
	const noMonths = view === "Month" && !monthsWaiting && monthList != null && months.length === 0;
	/** The last cards stay up while the next month is fetched. Going to another view starts again. */
	const [shownIn, setShownIn] = useState<string | null>(null);
	if (!waiting && path && shownIn !== view) setShownIn(view);
	const loading = appConfig.forceSkeletonView || (!noSeasons && !noMonths && (!path || waiting) && !(shownIn === view && rankings.length > 0));

	const at = months.indexOf(month ?? "");
	const seasonAt = seasons.indexOf(monthSeason ?? "");
	const pastAt = past.indexOf(pastSeason ?? "");
	const goMonth = (by: 1 | -1): (() => void) | null => {
		const next = months[at + by];
		if (next && at >= 0) return () => setPicked({ season: monthSeason, month: next });
		const other = seasons[seasonAt - by];
		return other && !monthsWaiting ? () => setPicked({ season: other, month: by === 1 ? "first" : null }) : null;
	};
	const goPast = (by: 1 | -1): (() => void) | null => {
		const other = past[pastAt - by];
		return other ? () => setPastPicked(other) : null;
	};
	const missing = me && !waiting && view !== "Past" && rankings.length > 0 && !rankings.some((r) => r.playerName === me);

	return (
		<div className='relative mx-auto flex w-full max-w-2xl flex-col px-3 pb-6 pt-2 md:px-4 md:pt-4' data-testid='podium-views'>
			<h1 className='page-title mb-3 text-center text-xl font-bold text-dorkinians-yellow md:text-2xl'>Players of the Month</h1>
			<Segments options={VIEWS} value={view} onChange={setView} label='Which players' />
			{view === "Month" ? (
				<Stepper testId='players-of-month-month-heading' label={title || "Month"} before='Earlier month' after='Later month' back={goMonth(-1)} on={goMonth(1)} value={month ?? ""} onPick={(v) => setPicked(seasons.includes(v) ? { season: v, month: null } : { season: monthSeason, month: v })}>
					<optgroup label={monthSeason ?? ""}>
						{months.map((m) => (
							<option key={m}>{m}</option>
						))}
					</optgroup>
					<optgroup label='Another season'>
						{seasons
							.filter((s) => s !== monthSeason)
							.map((s) => (
								<option key={s}>{s}</option>
							))}
					</optgroup>
				</Stepper>
			) : view === "Past" ? (
				<Stepper testId='players-of-month-season-heading' label={title || "Season"} before='Earlier season' after='Later season' back={goPast(-1)} on={goPast(1)} value={pastSeason ?? ""} onPick={setPastPicked}>
					{past.map((s) => (
						<option key={s}>{s}</option>
					))}
				</Stepper>
			) : (
				<p className='mb-1.5 grid min-h-12 place-items-center text-[17px] font-bold text-white' data-testid='players-of-month-season-heading'>
					{current ? `${current} so far` : ""}
				</p>
			)}
			{loading ? (
				<div data-testid='loading-skeleton'>
					<PodiumSketch champion={view === "Past"} />
				</div>
			) : noSeasons || failed ? (
				<p className='py-8 text-center text-white'>These could not be loaded. Pull down to try again.</p>
			) : (
				<div className={waiting ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={waiting}>
					{missing ? (
						<p className='mb-2 text-center text-sm text-white/85'>
							{me} has no fantasy points for {title}.
						</p>
					) : null}
					{view === "Past" ? <Champion best={rankings[0]} season={title} stale={waiting} /> : <TopThree key={view} rankings={rankings} when={when} title={title} stale={waiting} />}
					<Ranks key={title} rankings={rankings} from={view === "Past" ? 1 : rankings.length >= 3 ? 3 : 0} when={when} watch={title} />
				</div>
			)}
		</div>
	);
}
