"use client";

import { Sketch, WrappedSketch } from "@/components/skeletons/Sketches";
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type CSSProperties,
	type LegacyRef,
	type ReactNode,
} from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { PauseIcon, PlayIcon } from "@heroicons/react/24/solid";
import { toBlob } from "html-to-image";
import { paintSvgs } from "@/lib/motion/still";
import { getPlayerProfileHref } from "@/lib/profile/slug";
import { featureFlags } from "@/config-and-release/config";
import { getPublicSiteRoot } from "@/lib/utils/publicSiteUrl";
import { formatRecordingDateMobile, formatRecordingScore } from "@/lib/utils/recordingsDisplay";
import {
	parseWrappedIncludeFriendlies,
	parseWrappedYear,
	WRAPPED_FRIENDLIES_PARAM,
	wrappedFriendliesQuery,
} from "@/lib/wrapped/periodFilter";
import { CalendarFlip, Crowd, Digits, FinaleCard, FinaleTakeover, MatchCount, MatchScreen, Partners, PointsTally, RatingDial, RoadTrip, SplitPush, StreakFire, TypeReel, type FinaleStat } from "@/components/wrapped/moments";
import FitHeight from "@/components/motion/FitHeight";
import { useFeatureRelease } from "@/lib/features/appVersionGate";
import WrappedOpening from "@/components/motion/WrappedOpening";
import { isMotionOn, useMatchday, useMotionOn } from "@/lib/motion/preference";
import { claimEntrance } from "@/lib/motion/seen";
import type { WrappedData, WrappedDeferredData, WrappedInitialData, WrappedLeagueTableRow } from "@/lib/wrapped/types";
import {
	remainingAfterElapsed,
	tickSlideAutoplay,
	readWrappedSpeed,
	remainingAtSpeed,
	saveWrappedSpeed,
	WRAPPED_AUTOPLAY_MS,
	WRAPPED_SPEEDS,
	type WrappedSpeed,
	WRAPPED_AUTOPLAY_TICK_MS,
} from "@/lib/wrapped/slideAutoplay";

const SWIPE_PX = 56;
const VEO_WRAP_PREVIEW_COUNT = 3;
const DEFAULT_SLIDE_IDS: number[] = [1, 2, 3, 4, 12, 5, 6, 11, 10, 7, 8, 9];

function formatOrdinal(n: number): string {
	const abs = Math.floor(Math.abs(n));
	const j = abs % 10;
	const k = abs % 100;
	if (j === 1 && k !== 11) return `${abs}st`;
	if (j === 2 && k !== 12) return `${abs}nd`;
	if (j === 3 && k !== 13) return `${abs}rd`;
	return `${abs}th`;
}

function partnerInitials(name: string): string {
	if (!name || name === "-") return "?";
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return "?";
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatWrappedShareFilename(playerName: string, season: string, slideId: number): string {
	const namePart = playerName
		.trim()
		.replace(/\s+/g, "_")
		.replace(/[^\w\-]+/g, "");
	const seasonPart = season.trim().replace(/\//g, "_").replace(/-/g, "_");
	return `${namePart}_Dorkinians_Wrapped_${seasonPart}_Slide_${slideId}`;
}

function formatLeagueGoalDiff(gd: number): string {
	return gd > 0 ? `+${gd}` : `${gd}`;
}

function formatPenaltySuffix(count: number): string {
	if (count <= 0) return "";
	if (count === 1) return "(1 penalty)";
	return `(${count} penalties)`;
}

function safeNumber(value: unknown, fallback = 0): number {
	const n = typeof value === "number" ? value : Number(value);
	return Number.isFinite(n) ? n : fallback;
}

function WrappedLeagueSnapshotTable({ row }: { row: WrappedLeagueTableRow }) {
	return (
		<div className='mt-3 rounded-lg border border-white/10 bg-black/20 overflow-x-auto' data-testid='wrapped-league-snapshot-table'>
			<table className='w-full min-w-[280px] border-collapse text-left text-[10px] sm:text-xs text-white/90'>
				<thead>
					<tr className='border-b border-white/15 text-white/55'>
						<th scope='col' className='py-1.5 pr-1 font-semibold'>
							#
						</th>
						<th scope='col' className='py-1.5 pr-1 font-semibold'>
							Team
						</th>
						<th scope='col' className='py-1.5 px-0.5 text-center font-semibold'>
							P
						</th>
						<th scope='col' className='py-1.5 px-0.5 text-center font-semibold'>
							W
						</th>
						<th scope='col' className='py-1.5 px-0.5 text-center font-semibold'>
							D
						</th>
						<th scope='col' className='py-1.5 px-0.5 text-center font-semibold'>
							L
						</th>
						<th scope='col' className='py-1.5 px-0.5 text-center font-semibold'>
							GF
						</th>
						<th scope='col' className='py-1.5 px-0.5 text-center font-semibold'>
							GA
						</th>
						<th scope='col' className='py-1.5 px-0.5 text-center font-semibold'>
							GD
						</th>
						<th scope='col' className='py-1.5 pl-0.5 text-center font-semibold'>
							Pts
						</th>
					</tr>
				</thead>
				<tbody>
					<tr className='border-b border-white/5'>
						<td className='py-1.5 pr-1 tabular-nums text-white font-medium'>{row.position}</td>
						<td className='py-1.5 pr-1 max-w-[7rem] sm:max-w-none break-words'>{row.team}</td>
						<td className='py-1.5 px-0.5 text-center tabular-nums'>{row.played}</td>
						<td className='py-1.5 px-0.5 text-center tabular-nums'>{row.won}</td>
						<td className='py-1.5 px-0.5 text-center tabular-nums'>{row.drawn}</td>
						<td className='py-1.5 px-0.5 text-center tabular-nums'>{row.lost}</td>
						<td className='py-1.5 px-0.5 text-center tabular-nums'>{row.goalsFor}</td>
						<td className='py-1.5 px-0.5 text-center tabular-nums'>{row.goalsAgainst}</td>
						<td className='py-1.5 px-0.5 text-center tabular-nums'>{formatLeagueGoalDiff(row.goalDifference)}</td>
						<td className='py-1.5 pl-0.5 text-center tabular-nums font-medium text-white'>{row.points}</td>
					</tr>
				</tbody>
			</table>
		</div>
	);
}

const CARD =
	"rounded-2xl border border-[#E8C547]/20 bg-[rgba(17,25,14,0.88)] backdrop-blur-md p-4 md:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.45)] max-w-lg w-full mx-auto ring-1 ring-inset ring-white/[0.06] min-h-[45vh] md:min-h-[280px] flex flex-col overflow-hidden";

/** Cards are thrown in and swept away in the direction you are going. */
const THROW: Variants = {
	in: (dir: number) => ({ x: `${dir * 105}%`, rotate: dir * 9, opacity: 0.4 }),
	rest: { x: 0, rotate: 0, opacity: 1, transition: { type: "spring", stiffness: 230, damping: 23 } },
	out: (dir: number) => ({ x: `${dir * -110}%`, rotate: dir * -9, opacity: 0.4, transition: { duration: 0.2, ease: "easeIn" } }),
};

const wmDelay = (ms: number): CSSProperties => ({ "--d": `${ms}ms` }) as CSSProperties;

const ACCENT = "text-[#E8C547]";
const MINT = "text-[#5DCAA5]";

function mergeWrappedData(initial: WrappedInitialData, deferred: WrappedDeferredData): WrappedData {
	return {
		...initial,
		...deferred,
	};
}

function SlideFrame({
	children,
	slideRef,
	playerName,
	seasonLabel,
	showShareHeader,
	topRight,
	timerPct,
	showTimer,
	speedControl,
	footerControls,
}: {
	children: ReactNode;
	slideRef: LegacyRef<HTMLDivElement>;
	playerName: string;
	seasonLabel: string;
	showShareHeader: boolean;
	topRight?: ReactNode;
	timerPct: number;
	showTimer: boolean;
	speedControl?: ReactNode;
	footerControls: ReactNode;
}) {
	const matchday = useMatchday();
	return (
		<div ref={slideRef} className={`${CARD} relative flex-1`} data-testid='wrapped-slide-card'>
			<div className='pointer-events-none absolute -bottom-16 -right-14 z-0 opacity-[0.18] select-none' aria-hidden='true'>
				<img
					src='/icons/icon-512x512.png'
					alt=''
					width={512}
					height={512}
					loading='eager'
					decoding='sync'
					fetchPriority={featureFlags.wrappedPriorityLogos ? "high" : "auto"}
					className='h-64 w-64 md:h-80 md:w-80'
				/>
			</div>
			{showShareHeader ? (
				<div className='relative z-10 mb-3 shrink-0 border-b border-white/10 pb-3'>
					<div className='flex items-center gap-3'>
						<img
							src='/icons/icon-96x96.png'
							alt='Dorkinians FC'
							width={32}
							height={32}
							loading='eager'
							decoding='sync'
							fetchPriority={featureFlags.wrappedPriorityLogos ? "high" : "auto"}
							className='h-8 w-8 rounded-full border border-[#E8C547]/40'
						/>
						<div className='min-w-0'>
							<p className='text-[10px] text-[#E8C547]/95 uppercase tracking-widest font-semibold truncate'>
								Dorkinians Wrapped {seasonLabel}
							</p>
							<p className='text-sm md:text-base font-bold text-white truncate'>{playerName}</p>
						</div>
					</div>
				</div>
			) : null}
			{topRight ? (
				<div className='pointer-events-none absolute top-4 right-4 z-10 md:top-6 md:right-6'>{topRight}</div>
			) : null}
			{matchday ? (
				<FitHeight className='relative z-10 flex-1 min-h-0 overflow-y-hidden [&_p]:text-base [&_li]:text-base'>{children}</FitHeight>
			) : (
				<div className='relative z-10 flex-1 flex flex-col justify-center min-h-0 overflow-y-hidden [&_p]:text-base [&_li]:text-base'>{children}</div>
			)}
			<div className='relative z-10 mt-2 pt-2 border-t border-white/10 shrink-0' data-wrapped-no-swipe data-wrapped-no-share='true'>
				{showTimer ? (
					<div className='flex justify-center mb-2' data-testid='wrapped-slide-timer'>
						<div className='relative h-1 w-48 max-w-[88%] rounded-full bg-white/25 overflow-hidden'>
							<div
								className='absolute top-0 right-0 h-full rounded-full bg-white transition-[width] duration-150 ease-linear'
								style={{ width: `${timerPct}%` }}
							/>
						</div>
					</div>
				) : null}
				{showTimer ? speedControl : null}
				<div className='flex flex-wrap items-center justify-center gap-2'>{footerControls}</div>
			</div>
		</div>
	);
}

function FinalSlideFullSiteLink({ periodNoun }: { periodNoun: string }) {
	const root = getPublicSiteRoot();
	return (
		<>
			<p className={`${ACCENT} text-sm font-semibold uppercase tracking-wide mb-1`}>That&apos;s a wrap</p>
			<h2 className='text-xl md:text-3xl font-bold text-white mb-2'>Thanks for the {periodNoun}</h2>
			<p className='text-white/80 text-sm'>
				Share your story and come back for more stats on the{" "}
				<a
					data-testid='wrapped-full-site-link'
					href={`${root}/`}
					className='text-[#5DCAA5] font-semibold underline decoration-[#5DCAA5] underline-offset-2 hover:text-[#E8C547] hover:decoration-[#E8C547]'
					target='_blank'
					rel='noopener noreferrer'>
					full site
				</a>
			</p>
		</>
	);
}

export default function WrappedExperience({ playerSlug }: { playerSlug: string }) {
	const searchParams = useSearchParams();
	const seasonQ = searchParams.get("season")?.trim();
	const yearQ = parseWrappedYear(searchParams.get("year"));
	const includeFriendlies = parseWrappedIncludeFriendlies(searchParams.get(WRAPPED_FRIENDLIES_PARAM));

	const [data, setData] = useState<WrappedData | null>(null);
	const [initialData, setInitialData] = useState<WrappedInitialData | null>(null);
	const [deferredData, setDeferredData] = useState<WrappedDeferredData | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadingDeferred, setLoadingDeferred] = useState(false);
	const [index, setIndex] = useState(0);
	const [timerPct, setTimerPct] = useState(100);
	const [isPaused, setIsPaused] = useState(false);
	const [shareOpen, setShareOpen] = useState(false);
	const [isCapturingShare, setIsCapturingShare] = useState(false);
	const matchday = useMatchday();
	const motionOn = useMotionOn();
	/** Which way the cards are travelling, and whether this slide has been told to jump to its finished state. */
	const [opening, setOpening] = useState(false);
	const [travel, setTravel] = useState<{ index: number; dir: 1 | -1; finished: boolean }>({ index: 0, dir: 1, finished: false });
	if (travel.index !== index) setTravel({ index, dir: index > travel.index ? 1 : -1, finished: false });
	const finishSlide = useCallback(() => setTravel((t) => (t.finished ? t : { ...t, finished: true })), []);
	const slideRef = useRef<HTMLDivElement | null>(null);
	const remainingMsRef = useRef(WRAPPED_AUTOPLAY_MS);
	const speedOn = useFeatureRelease("wrappedSpeed");
	const [speed, setSpeed] = useState<WrappedSpeed>("normal");
	const slideMs = WRAPPED_SPEEDS[speed];
	/** Set before the timer restarts, so what is left of this slide is stretched or squeezed to match. */
	const pickedSpeed = useRef<{ from: WrappedSpeed; to: WrappedSpeed } | null>(null);
	const changeSpeed = (to: WrappedSpeed): void => {
		if (to === speed) return;
		pickedSpeed.current = { from: speed, to };
		saveWrappedSpeed(to);
		setSpeed(to);
	};
	const lastIndexRef = useRef(0);

	const pointerSwipe = useRef<{ x: number; y: number; pointerId: number } | null>(null);
	const touchStart = useRef<{ x: number; y: number } | null>(null);
	const swipeLockUntil = useRef(0);

	useEffect(() => {
		let cancelled = false;
		const openOnce = (): void => setOpening(isMotionOn() && claimEntrance(`wrapped-opening:${playerSlug}:${yearQ ?? seasonQ ?? ""}`));
		(async () => {
			setLoading(true);
			setError(null);
			setData(null);
			setInitialData(null);
			setDeferredData(null);
			try {
				const periodQ =
					yearQ != null ? `year=${yearQ}`
					: seasonQ ? `season=${encodeURIComponent(seasonQ)}`
					: "";
				const queryParts = [periodQ, wrappedFriendliesQuery(includeFriendlies)].filter((part) => part.length > 0);
				const q = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
				if (featureFlags.wrappedStagedLoad) {
					const initialUrl = `/api/wrapped/${encodeURIComponent(playerSlug)}${q}${q ? "&" : "?"}stage=initial`;
					let initialRes = await fetch(initialUrl, {
						signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(45_000) : undefined,
					}).catch(() => null);
					if (!initialRes || !initialRes.ok) {
						// One retry after cold-start / timeout
						initialRes = await fetch(initialUrl, {
							signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(45_000) : undefined,
						});
					}
					const initialJson = await initialRes.json();
					if (!initialRes.ok) {
						throw new Error(initialJson?.error || "Could not load wrapped");
					}
					if (cancelled) return;
					setInitialData(initialJson as WrappedInitialData);
					openOnce();
					if (typeof performance !== "undefined") {
						performance.mark("wrapped:first-slide-visible");
					}

					setLoading(false);
					setLoadingDeferred(true);
					const runDeferred = async () => {
						try {
							const deferredRes = await fetch(
								`/api/wrapped/${encodeURIComponent(playerSlug)}${q}${q ? "&" : "?"}stage=deferred`,
							);
							const deferredJson = await deferredRes.json();
							if (!deferredRes.ok) {
								throw new Error(deferredJson?.error || "Could not load wrapped details");
							}
							if (!cancelled) {
								const nextDeferred = (deferredJson?.deferred ?? null) as WrappedDeferredData | null;
								if (nextDeferred) {
									setDeferredData(nextDeferred);
									setData(mergeWrappedData(initialJson as WrappedInitialData, nextDeferred));
									if (typeof performance !== "undefined") {
										performance.mark("wrapped:deferred-slides-ready");
									}
								}
							}
						} catch (e) {
							if (!cancelled) {
								setError(e instanceof Error ? e.message : "Could not load wrapped details");
							}
						} finally {
							if (!cancelled) {
								setLoadingDeferred(false);
							}
						}
					};
					const hasIdle = typeof window !== "undefined" && "requestIdleCallback" in window;
					if (hasIdle) {
						(window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(() => {
							void runDeferred();
						});
					} else {
						setTimeout(() => {
							void runDeferred();
						}, 0);
					}
					return;
				}

				const res = await fetch(`/api/wrapped/${encodeURIComponent(playerSlug)}${q}`);
				const json = await res.json();
				if (!res.ok) {
					throw new Error(json?.error || "Could not load wrapped");
				}
				if (!cancelled) {
					setData(json as WrappedData);
					openOnce();
					if (typeof performance !== "undefined") {
						performance.mark("wrapped:first-slide-visible");
					}
				}
			} catch (e) {
				if (!cancelled) {
					setError(e instanceof Error ? e.message : "Could not load wrapped");
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [playerSlug, seasonQ, yearQ, includeFriendlies]);

	useEffect(() => {
		const saved = readWrappedSpeed();
		if (!speedOn || saved === "normal") return;
		pickedSpeed.current = { from: "normal", to: saved };
		// eslint-disable-next-line react-hooks/set-state-in-effect -- saved on this device, so unknown until it is on screen
		setSpeed(saved);
	}, [speedOn]);

	useEffect(() => {
		setIndex(0);
	}, [seasonQ, yearQ, includeFriendlies, playerSlug]);

	useEffect(() => {
		const html = document.documentElement;
		const body = document.body;
		const prevHtmlOx = html.style.overflowX;
		const prevBodyOx = body.style.overflowX;
		const prevHtmlOy = html.style.overflowY;
		const prevBodyOy = body.style.overflowY;
		html.style.overflowX = "hidden";
		body.style.overflowX = "hidden";
		html.style.overflowY = "hidden";
		body.style.overflowY = "hidden";
		html.style.setProperty("overscroll-behavior-x", "none");
		body.style.setProperty("overscroll-behavior-x", "none");
		html.style.setProperty("overscroll-behavior-y", "none");
		body.style.setProperty("overscroll-behavior-y", "none");
		return () => {
			html.style.overflowX = prevHtmlOx;
			body.style.overflowX = prevBodyOx;
			html.style.overflowY = prevHtmlOy;
			body.style.overflowY = prevBodyOy;
			html.style.removeProperty("overscroll-behavior-x");
			body.style.removeProperty("overscroll-behavior-x");
			html.style.removeProperty("overscroll-behavior-y");
			body.style.removeProperty("overscroll-behavior-y");
		};
	}, []);

	useEffect(() => {
		if (loading) return;
		if (typeof performance === "undefined") return;
		const raf = requestAnimationFrame(() => {
			performance.mark("wrapped:logo-visible");
		});
		return () => cancelAnimationFrame(raf);
	}, [loading]);

	const slideIds = useMemo(() => {
		if (!data) return DEFAULT_SLIDE_IDS;
		const showTeamSeasonSlide =
			data.wrappedLeaguePointsContributed > 0 ||
			data.wrappedCupTiesAdvanced > 0 ||
			(data.wrappedTrophiesWon?.length ?? 0) > 0;
		const showDistanceSlide = data.wrappedAwayApps > 0;
		const ids: number[] = [1, 2, 3, 4, 12, 5, 6];
		if (showTeamSeasonSlide) ids.push(11);
		if (data.veoFixtures?.length) ids.push(10);
		if (data.longestStreakValue != null && data.longestStreakValue >= 3) ids.push(7);
		if (showDistanceSlide) ids.push(8);
		ids.push(9);
		return ids;
	}, [data]);

	const total = slideIds.length;
	const currentSlideId = slideIds[index] ?? 1;

	const go = useCallback((dir: -1 | 1) => {
		setIndex((i) => Math.min(total - 1, Math.max(0, i + dir)));
	}, [total]);

	useEffect(() => {
		if (pickedSpeed.current) {
			remainingMsRef.current = remainingAtSpeed(remainingMsRef.current, pickedSpeed.current.from, pickedSpeed.current.to);
			pickedSpeed.current = null;
		}
		if (lastIndexRef.current !== index) {
			remainingMsRef.current = slideMs;
			lastIndexRef.current = index;
			setTimerPct(100);
		}
		if (!data || total <= 0) return;
		if (index >= total - 1) {
			setTimerPct(100);
			return;
		}
		if (isPaused || opening) return;
		const duration = remainingMsRef.current;
		const startedAt = Date.now();
		const iv = setInterval(() => {
			const elapsed = Date.now() - startedAt;
			const tick = tickSlideAutoplay(duration, elapsed, slideMs);
			remainingMsRef.current = tick.remainingMs;
			setTimerPct(tick.timerPct);
			if (tick.shouldAdvance) {
				setIndex((i) => Math.min(total - 1, i + 1));
			}
		}, WRAPPED_AUTOPLAY_TICK_MS);
		return () => {
			clearInterval(iv);
			remainingMsRef.current = remainingAfterElapsed(duration, Date.now() - startedAt);
		};
	}, [index, data, total, isPaused, opening, slideMs]);

	const applySwipe = useCallback(
		(dx: number, dy: number) => {
			if (Date.now() < swipeLockUntil.current) return;
			if (Math.abs(dx) < SWIPE_PX) return;
			if (Math.abs(dx) < Math.abs(dy)) return;
			swipeLockUntil.current = Date.now() + 450;
			if (dx < 0) go(1);
			else go(-1);
		},
		[go],
	);

	const onTouchStartSwipe = (e: React.TouchEvent) => {
		const t = e.changedTouches[0];
		if (!t) return;
		const el = e.target as HTMLElement | null;
		if (el?.closest("a, button, input, select, textarea, [data-wrapped-no-swipe]")) return;
		touchStart.current = { x: t.clientX, y: t.clientY };
	};
	const onTouchEndSwipe = (e: React.TouchEvent) => {
		const start = touchStart.current;
		touchStart.current = null;
		if (!start) return;
		const t = e.changedTouches[0];
		if (!t) return;
		applySwipe(t.clientX - start.x, t.clientY - start.y);
	};

	const onPointerDownSwipe = (e: React.PointerEvent) => {
		if (e.button !== 0) return;
		const t = e.target as HTMLElement | null;
		if (t?.closest("a, button, input, select, textarea, [data-wrapped-no-swipe]")) return;
		pointerSwipe.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
		try {
			(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
		} catch {
			/* ignore */
		}
	};

	const onPointerUpSwipe = (e: React.PointerEvent) => {
		const s = pointerSwipe.current;
		if (!s || s.pointerId !== e.pointerId) return;
		pointerSwipe.current = null;
		try {
			(e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
		} catch {
			/* ignore */
		}
		// A tap on the card finishes whatever is still moving.
		if (Math.abs(e.clientX - s.x) < 8 && Math.abs(e.clientY - s.y) < 8) finishSlide();
		applySwipe(e.clientX - s.x, e.clientY - s.y);
	};

	const onPointerCancelSwipe = (e: React.PointerEvent) => {
		if (pointerSwipe.current?.pointerId === e.pointerId) pointerSwipe.current = null;
	};

	const shareSeasonText = useMemo(() => {
		if (!data) return "";
		return data.period === "calendar" ?
				`${data.playerName} - Dorkinians Calendar Wrapped ${data.season}`
			:	`${data.playerName} - Dorkinians Wrapped ${data.season}`;
	}, [data]);

	const shareSlideText = useMemo(() => {
		if (!data) return "";
		return `Check out my ${data.period === "calendar" ? data.season : "season"} stats! ${data.wrappedUrl.replace(/^https?:\/\//, "")}`;
	}, [data]);

	const captureAndShareSlide = useCallback(async () => {
		const el = slideRef.current;
		if (!el || !data) return;
		try {
			finishSlide();
			setIsCapturingShare(true);
			await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
			const unpaint = paintSvgs(el);
			const blob = await toBlob(el, {
				pixelRatio: 2,
				backgroundColor: "#141a10",
				cacheBust: true,
				filter: (node) =>
					!(
						node instanceof HTMLElement &&
						node.dataset.wrappedNoShare === "true"
					),
			}).finally(unpaint);
			if (!blob) return;
			const fname = `${formatWrappedShareFilename(data.playerName, data.season, currentSlideId)}.png`;
			const file = new File([blob], fname, { type: "image/png" });

			if (navigator.canShare?.({ files: [file] })) {
				await navigator.share({
					files: [file],
					title: `${data.playerName} - Dorkinians Wrapped`,
					text: shareSlideText,
				});
				return;
			}

			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = fname;
			a.click();
			URL.revokeObjectURL(url);
		} catch (e) {
			console.warn("Share slide failed", e);
		} finally {
			setIsCapturingShare(false);
		}
	}, [data, currentSlideId, shareSlideText, finishSlide]);

	const shareSeasonWrapped = useCallback(async () => {
		if (!data) return;
		try {
			if (navigator.share) {
				await navigator.share({
					title: shareSeasonText,
					text: shareSeasonText,
					url: data.wrappedUrl,
				});
				return;
			}
			await navigator.clipboard.writeText(`${shareSeasonText}\n${data.wrappedUrl}`);
		} catch (e) {
			console.warn("Share season failed", e);
			try {
				await navigator.clipboard.writeText(`${shareSeasonText}\n${data.wrappedUrl}`);
			} catch {
				/* ignore */
			}
		}
	}, [data, shareSeasonText]);

	if (loading) {
		return (
			<div className='relative min-h-screen min-h-[100dvh] w-full max-w-[100dvw] overflow-x-hidden overscroll-x-none flex flex-col items-center justify-center gap-3 bg-[#12180e] text-white'>
				<Sketch as={<WrappedSketch label={yearQ != null ? "Loading your year…" : "Loading your season…"} />} old={<p className='text-white/70'>{yearQ != null ? "Loading your year…" : "Loading your season…"}</p>} />
			</div>
		);
	}

	const activeData = data ?? initialData;

	if (error || !activeData) {
		return (
			<div className='relative min-h-screen min-h-[100dvh] w-full max-w-[100dvw] overflow-x-hidden overscroll-x-none flex flex-col items-center justify-center gap-4 px-6 bg-[#12180e] text-white'>
				<p className='text-center text-white/85'>{error || "Something went wrong"}</p>
				<Link href='/' className='text-[#E8C547] underline'>
					Back to home
				</Link>
			</div>
		);
	}

	{
		const data = activeData as WrappedData;
		const isCalendar = data.period === "calendar";
		const periodNoun = isCalendar ? "year" : "season";
		const periodTotalLabel = isCalendar ? "Year total" : "Season total";
		const wrappedTitle = isCalendar ? `Dorkinians Calendar Wrapped ${data.season}` : `Dorkinians Wrapped ${data.season}`;

	const finaleStats: FinaleStat[] = [
		{ label: "Matches", value: data.totalMatches },
		{ label: "Goals", value: data.totalGoals + data.totalPenaltiesScored },
		{ label: "Assists", value: data.totalAssists },
		{ label: "MoM", value: data.totalMom },
		{ label: "Starts", value: data.totalStarts },
		{ label: "Minutes", value: data.totalMinutes },
	];

	const renderSlide = () => {
		switch (currentSlideId) {
			case 1:
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Overview</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-1 leading-tight'>{isCalendar ? `Your ${data.season}` : `Your ${data.season} season`}</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? (
							<>
								<p className='text-white/70 text-base'>This {periodNoun} you played</p>
								<MatchCount matches={data.totalMatches} />
							</>
						) : (
						<p className='text-white/55 text-base mb-2'>
							This {periodNoun} you played{"  "}
							<span className={`text-2xl sm:text-3xl font-extrabold ${ACCENT} tabular-nums leading-none`}>
								{data.totalMatches}
							</span>{" "}
							<span className={`font-semibold ${ACCENT}`}>matches</span>
						</p>
						)}
						<p className='text-white/75 text-base leading-snug mb-2'>
							<span className='text-white/55'>{data.totalMinutes.toLocaleString()} minutes</span>
							{" · "}
							<span className={MINT}>{data.totalStarts}</span> starts
						</p>
						<p className='text-white/75 text-base leading-snug mb-2'>
							Most played position: <span className='text-white font-medium'>{data.mostPlayedPosition}</span>
						</p>
						<p className='text-white/75 text-base leading-snug mb-6'>
							Most played for team: <span className='text-white font-medium'>{data.wrappedDominantTeam || "-"}</span>
						</p>
						<div className='grid grid-cols-3 gap-1.5 text-center border-y border-white/10 py-2.5'>
							<div className='wm-stat' style={wmDelay(1500)}>
								<p className={`text-2xl font-bold ${ACCENT}`}>{data.totalGoals + data.totalPenaltiesScored}</p>
								<p className='text-white/45 text-[10px] sm:text-xs mt-0.5'>
									Goals
									{data.totalPenaltiesScored > 0 ? (
										<span className='block'>{formatPenaltySuffix(data.totalPenaltiesScored)}</span>
									) : null}
								</p>
							</div>
							<div className='wm-stat border-l border-r border-white/10' style={wmDelay(1680)}>
								<p className={`text-2xl font-bold ${ACCENT}`}>{data.totalAssists}</p>
								<p className='text-white/45 text-[10px] sm:text-xs mt-0.5'>Assists</p>
							</div>
							<div className='wm-stat' style={wmDelay(1860)}>
								<p className={`text-2xl font-bold ${ACCENT}`}>{data.totalMom}</p>
								<p className='text-white/45 text-[10px] sm:text-xs mt-0.5'>MoM</p>
							</div>
						</div>
					</>
				);
			case 2:
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Percentile</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-2'>Versus the squad</h2>
						<div className='border-t border-white/10 my-2' />
						<p className='text-white/85 text-base sm:text-lg leading-snug'>
							You played more matches than <span className={`${MINT} font-semibold`}>{matchday ? <Digits value={`${safeNumber(data.matchesPercentile)}%`} delay={400} /> : `${data.matchesPercentile}%`}</span> of
							the club this {periodNoun}
						</p>
						{matchday ? <Crowd percentile={data.matchesPercentile} /> : null}
					</>
				);
			case 3:
				{
				const bestMonthGoals = safeNumber(data.bestMonthGoals);
				const bestMonthPenaltiesScored = safeNumber(data.bestMonthPenaltiesScored);
				const bestMonthAssists = safeNumber(data.bestMonthAssists);
				const bestMonthMom = safeNumber(data.bestMonthMom);
				const bestMonthMatches = safeNumber(data.bestMonthMatches);
				const bestMonthFantasyPoints = safeNumber(data.bestMonthFantasyPoints);
				const bestMonthMinutes = safeNumber(data.bestMonthMinutes);
				const bestMonthStarts = safeNumber(data.bestMonthStarts);
				const bestMonthYellowCards = safeNumber(data.bestMonthYellowCards);
				const bestMonthRedCards = safeNumber(data.bestMonthRedCards);
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Best month</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-2'>{data.bestMonth}</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? <CalendarFlip month={data.bestMonth} /> : null}
						<p className='text-white/75 text-xs sm:text-sm mb-2'>
							<span className={MINT}>{bestMonthMatches}</span> games · {" "}
							<span className={MINT}>{bestMonthFantasyPoints}</span> {" "} Fantasy Points
						</p>
						<p className='text-white/85 text-base sm:text-lg mb-1.5'>
							{bestMonthGoals + bestMonthPenaltiesScored} goals {formatPenaltySuffix(bestMonthPenaltiesScored)} · {bestMonthAssists} assists · {bestMonthMom} MoM
						</p>
						<p className='text-white/70 text-xs sm:text-sm'>
							{bestMonthMinutes.toLocaleString()} mins · {bestMonthStarts} starts ·{" "}
							{bestMonthYellowCards}Y · {bestMonthRedCards}R
						</p>
					</>
				);
				}
			case 4:
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Teammate</p>
						<p className='text-white/50 text-base mb-2'>Your most trusted teammate</p>
						<div className='border-t border-white/10 my-2' />
						{data.topPartnerName === "-" ? (
							<p className='text-white/85 text-lg leading-relaxed'>
								Partnership stats will show here once you have shared games this {periodNoun}.
							</p>
						) : (
							<div className='flex flex-col items-center text-center gap-2'>
								{matchday ? <Partners me={data.playerName} partner={data.topPartnerName} winRate={data.topPartnerWinRate} /> : (
								<div
									className={`flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full border-2 border-[#5DCAA5]/50 bg-[rgba(30,45,30,0.6)] text-2xl sm:text-3xl font-bold ${MINT}`}>
									{partnerInitials(data.topPartnerName)}
								</div>
								)}
								<h2 className='text-lg md:text-2xl font-bold text-white leading-tight'>{data.topPartnerName}</h2>
								<p className='text-white/80 text-sm sm:text-base leading-snug'>
									You played <span className={MINT}>{data.topPartnerMatches} matches</span> together
									<br />
									Win rate together: <span className={MINT}>{data.topPartnerWinRate}%</span>
								</p>
							</div>
						)}
					</>
				);
			case 5:
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Player type</p>
						<p className='text-white/50 text-base mb-2'>Your player type this {periodNoun}</p>
						<div className='border-t border-white/10 my-2' />
						{matchday ? <TypeReel type={data.playerType ?? "-"} /> : <h2 className={`text-xl md:text-3xl font-bold ${MINT} mb-2 leading-tight`}>{data.playerType}</h2>}
						<p className='text-white/70 text-sm sm:text-base leading-snug'>{data.playerTypeReason}</p>
					</>
				);
			case 6:
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Peak match</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-1 leading-tight'>
							Match rating {matchday ? null : <span className={ACCENT}>{data.peakMatchRating}</span>}
						</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? <RatingDial rating={data.peakMatchRating} /> : null}
						<p className='wm-score text-white/75 text-sm sm:text-base mb-1'>
							Result: <span className={`font-semibold ${MINT}`}>{data.peakMatchResultLabel}</span>
							{" · "}
							<span className='text-white font-medium'>{data.peakMatchScoreline}</span>
							{" "}vs {data.peakMatchOpposition}
						</p>
						
						<p className='text-white/70 text-xs sm:text-sm'>
						{data.peakMatchStarted ? "Started" : "Sub"} · {data.peakMatchMinutes} mins {data.peakMatchGoals + data.peakMatchPenaltiesScored > 0 ? "· " + (data.peakMatchGoals + data.peakMatchPenaltiesScored) + "G " + formatPenaltySuffix(data.peakMatchPenaltiesScored) : ""} {data.peakMatchMomCount > 0 ? "· " + data.peakMatchMomCount + " MoM" : ""} {data.peakMatchAssists > 0 ? "· " + data.peakMatchAssists + "A" : ""} {data.peakMatchYellowCards > 0 ? "· " + data.peakMatchYellowCards + "Y" : ""} {data.peakMatchRedCards > 0 ? "· " + data.peakMatchRedCards + "R" : ""}
						</p>

						<p className='text-white/70 text-xs sm:text-sm'>
						<span className={`font-semibold ${MINT}`}>{data.peakMatchFantasyPoints}</span> Fantasy Points
						</p>
					</>
				);
			case 11: {
				const teamLabel = data.wrappedDominantTeam?.trim() || "your main XI";
				const divSuffix =
					data.wrappedDominantTeamLeagueDivision?.trim() ?
						` (${data.wrappedDominantTeamLeagueDivision.trim()})`
					:	"";
				// League finish / table / trophies are season-only; calendar Wrapped never shows them.
				const row = isCalendar ? null : data.wrappedDominantTeamLeagueRow;
				const trophies = isCalendar ? [] : (data.wrappedTrophiesWon ?? []);
				const leagueFinishLine =
					row && row.position > 0 ?
						<>
							<span className={MINT}>{teamLabel}</span> finished <span className={MINT}>{formatOrdinal(row.position)}</span> in the league{divSuffix}.
						</>
					:	null;
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>{isCalendar ? "Team year" : "Team season"}</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-2'>League Points and Cups</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? <PointsTally wins={data.wrappedLeagueWinsFromPlayedGames} draws={data.wrappedLeagueDrawsFromPlayedGames} points={data.wrappedLeaguePointsContributed} /> : null}
						<ul className='text-white/85 text-xs sm:text-sm md:text-base space-y-2 text-left' data-testid='wrapped-team-season-slide'>
							{data.wrappedLeaguePointsContributed > 0 ? (
								<li>
									<span className={`${MINT} font-semibold`}>{data.wrappedLeaguePointsContributed}</span> league points from
									games you played{" "}
									<span className='text-white/70'>
										({data.wrappedLeagueWinsFromPlayedGames} wins, {data.wrappedLeagueDrawsFromPlayedGames} draws)
									</span>
								</li>
							) : null}
							{data.wrappedCupTiesAdvanced > 0 ? (
								<li>
									<span className={`${MINT} font-semibold`}>{data.wrappedCupTiesAdvanced}</span> cup ties advanced
								</li>
							) : null}
							{leagueFinishLine ? <li className='text-white/70'>{leagueFinishLine}</li> : null}
						</ul>
						{row ? <WrappedLeagueSnapshotTable row={row} /> : null}
						{trophies.length > 0 ? (
							<div className='mt-3 text-left text-white/85 text-xs sm:text-sm md:text-base space-y-1.5'>
								{trophies.map((trophy) => (
									<p key={trophy} className='wm-cup'>
										{matchday ? <img src='/stat-icons/trophies/Trophy1.svg' alt='' width={34} height={34} className='mr-2 inline-block h-9 w-9 align-middle' /> : null}
										Won the <span className={MINT}>{trophy}</span>
									</p>
								))}
							</div>
						) : null}
					</>
				);
			}
			case 7: {
				const streakType = data.longestStreakType ?? "";
				const isDisciplineNoCardsStreak = /discipline|no\s*cards/i.test(streakType);
				let streakContextLine: string | null = null;
				if (/scoring/i.test(streakType)) {
					streakContextLine = `${periodTotalLabel}: ${data.totalGoals} goals`;
				} else if (/assist/i.test(streakType)) {
					streakContextLine = `${periodTotalLabel}: ${data.totalAssists} assists`;
				} else if (/clean/i.test(streakType)) {
					streakContextLine = `${periodTotalLabel}: ${data.totalCleanSheets} clean sheets`;
				} else if (/appearance/i.test(streakType)) {
					streakContextLine = `${periodTotalLabel}: ${data.totalMatches} appearances`;
				} else if (isDisciplineNoCardsStreak) {
					streakContextLine = `${periodTotalLabel}: ${data.totalYellowCards + data.totalRedCards} cards (${data.totalYellowCards}Y, ${data.totalRedCards}R)`;
				} else if (/win/i.test(streakType)) {
					streakContextLine = `${periodTotalLabel}: ${data.totalWins} wins, ${data.totalDraws} draws`;
				}
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Streak</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-2 leading-tight'>{data.longestStreakType}</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? (
							<>
								<StreakFire value={data.longestStreakValue ?? 0} />
								<p className={`text-center ${MINT}`}>{isDisciplineNoCardsStreak ? "games without a card" : "in a row"}</p>
							</>
						) : (
						<p className={`text-white/85 text-3xl sm:text-4xl ${MINT}`}>
							{data.longestStreakValue}
							{isDisciplineNoCardsStreak ? " games without a card" : ""}
						</p>
						)}
						{streakContextLine ? <p className='text-white/70 text-xs sm:text-sm mt-2'>{streakContextLine}</p> : null}
					</>
				);
			}
			case 12: {
				const homeLead = data.wrappedHomeWinRate - data.wrappedAwayWinRate;
				const homeLeadText = `${homeLead.toFixed(1)}%`;
				const homeLeadClass = homeLead >= 0 ? MINT : "text-red-400";
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Home vs Away</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-2'>Split story</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? <SplitPush home={data.wrappedHomeWinRate} away={data.wrappedAwayWinRate} /> : null}
						<div className='grid grid-cols-2 gap-2 text-sm'>
							<div className='rounded-lg border border-white/10 bg-black/15 p-2.5'>
								<p className='text-white/55 text-xs uppercase tracking-wide'>Home</p>
								<p className='text-white/90 mt-1'>{data.wrappedHomeApps} apps</p>
								<p className='text-white/70'>
									{data.wrappedHomeGoals + data.wrappedHomePenaltiesScored}G {formatPenaltySuffix(data.wrappedHomePenaltiesScored)} · {data.wrappedHomeAssists}A
								</p>
								<p className={MINT}>{data.wrappedHomeWinRate}% win rate</p>
							</div>
							<div className='rounded-lg border border-white/10 bg-black/15 p-2.5'>
								<p className='text-white/55 text-xs uppercase tracking-wide'>Away</p>
								<p className='text-white/90 mt-1'>{data.wrappedAwayApps} apps</p>
								<p className='text-white/70'>
									{data.wrappedAwayGoals + data.wrappedAwayPenaltiesScored}G {formatPenaltySuffix(data.wrappedAwayPenaltiesScored)} · {data.wrappedAwayAssists}A
								</p>
								<p className={MINT}>{data.wrappedAwayWinRate}% win rate</p>
							</div>
						</div>
						<p className='text-white/75 text-xs sm:text-sm mt-2'>
							Your win rate was higher at home by <span className={homeLeadClass}>{homeLeadText}</span>.
						</p>
					</>
				);
			}
			case 8:
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Distance</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-2'>On the road</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? <RoadTrip miles={data.totalDistance} /> : null}
						<p className='text-white/85 text-sm sm:text-base leading-snug'>{data.distanceEquivalent}</p>
					</>
				);
			case 10: {
				const veoAll = data.veoFixtures ?? [];
				const veoTotal = veoAll.length;
				const veoRows = veoAll.slice(0, VEO_WRAP_PREVIEW_COUNT);
				const statsHref = featureFlags.playerProfile ? getPlayerProfileHref(data.playerName) : "/";
				const showRecordingsDeepLink =
					featureFlags.playerProfile && featureFlags.playerStatsPlayerRecordings;
				const recordingsHref = `${statsHref}#player-recordings`;
				return (
					<>
						<p className={`${ACCENT} text-xs sm:text-sm font-semibold uppercase tracking-wide mb-1`}>Veo</p>
						<h2 className='text-xl md:text-3xl font-bold text-white mb-2'>Match videos</h2>
						<div className='border-t border-white/10 my-2' />
						{matchday ? <MatchScreen /> : null}
						<p className='text-white/70 text-base mb-2'>
							Fixtures you played with a Veo recording this {periodNoun}.
							{veoTotal > VEO_WRAP_PREVIEW_COUNT ? (
								<>
									{" "}
									Showing the {VEO_WRAP_PREVIEW_COUNT} most recent of {veoTotal}.
								</>
							) : null}
						</p>
						<ul
							className='text-left space-y-2 pr-1 touch-pan-y'
							style={{ touchAction: "pan-y" }}
							data-testid='wrapped-veo-list'>
							{veoRows.map((row) => {
								const scoreline = formatRecordingScore(row.result, row.goalsScored, row.goalsConceded, row.status);
								const metaBits = [row.team?.trim(), scoreline].filter(Boolean);
								return (
									<li key={`${row.fixtureId}-${row.veoLink}`} className='border-b border-white/10 pb-2'>
										<a
											href={row.veoLink}
											target='_blank'
											rel='noopener noreferrer'
											className='text-[#5DCAA5] text-sm font-medium hover:underline break-words'>
											{row.opposition || "Fixture"}
											{row.date ? ` · ${formatRecordingDateMobile(row.date)}` : ""}
										</a>
										{metaBits.length > 0 ? (
											<p className='text-white/50 text-xs mt-0.5 tabular-nums'>{metaBits.join(" · ")}</p>
										) : null}
									</li>
								);
							})}
						</ul>
						<p className='text-white/55 text-[10px] sm:text-xs mt-2 leading-snug' data-wrapped-no-swipe>
							See more on{" "}
							<Link
								href={statsHref}
								prefetch={false}
								className='text-[#5DCAA5] font-medium underline decoration-[#5DCAA5]/60 underline-offset-2 hover:text-[#E8C547] hover:decoration-[#E8C547]'>
								{featureFlags.playerProfile ? "player stats" : "home"}
							</Link>
							{showRecordingsDeepLink ? (
								<>
									{" and in "}
									<Link
										href={recordingsHref}
										prefetch={false}
										className='text-[#5DCAA5] font-medium underline decoration-[#5DCAA5]/60 underline-offset-2 hover:text-[#E8C547] hover:decoration-[#E8C547]'>
										Player Recordings
									</Link>
								</>
							) : null}
							.
						</p>
					</>
				);
			}
			default:
				return (
					<>
						{matchday ? <FinaleCard playerName={data.playerName} position={data.mostPlayedPosition} period={isCalendar ? data.season : `${data.season} season`} stats={finaleStats} /> : null}
						<FinalSlideFullSiteLink periodNoun={periodNoun} />
					</>
				);
		}
	};

	const profileExitHref = featureFlags.playerProfile ? getPlayerProfileHref(data.playerName) : "/";
	const profileExitLabel = featureFlags.playerProfile ? "Profile" : "Home";
	const showTimer = index < total - 1;

	const wrappedNavControls = (
		<>
			<button
				type='button'
				onClick={() => go(-1)}
				disabled={index <= 0}
				className='text-xs sm:text-sm px-3 py-1.5 rounded-lg border border-white/15 text-white/90 disabled:opacity-30'>
				Back
			</button>
			<button
				type='button'
				onClick={() => setIsPaused((p) => !p)}
				disabled={index >= total - 1}
				className='text-xs sm:text-sm px-3 py-1.5 rounded-lg border border-white/15 text-white/90 disabled:opacity-30'
				aria-label={isPaused ? "Resume autoplay" : "Pause autoplay"}>
				{isPaused ?
					<PlayIcon className='h-4 w-4 sm:h-5 sm:w-5' aria-hidden />
				:	<PauseIcon className='h-4 w-4 sm:h-5 sm:w-5' aria-hidden />}
			</button>
			<button
				type='button'
				onClick={() => go(1)}
				disabled={index >= total - 1}
				className='text-xs sm:text-sm px-3 py-1.5 rounded-lg border border-white/15 text-white/90 disabled:opacity-30'>
				Next
			</button>
			<button
				type='button'
				data-testid='wrapped-share-open'
				onClick={() => setShareOpen(true)}
				className='text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg bg-[#E8C547] text-black hover:opacity-90'>
				Share
			</button>
			{!loadingDeferred && total > 1 && index >= total - 1 ? (
				<button
					type='button'
					onClick={() => {
						remainingMsRef.current = slideMs;
						lastIndexRef.current = 0;
						setTimerPct(100);
						setIndex(0);
						setIsPaused(false);
					}}
					className='text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg bg-[#5DCAA5] text-black hover:opacity-90'>
					Restart
				</button>
			) : null}
		</>
	);

	return (
		<div
			className='own-look relative h-[100dvh] max-h-[100dvh] min-h-0 w-full max-w-[100dvw] overflow-x-hidden overflow-y-hidden overscroll-x-none flex flex-col text-white px-4 py-6 md:py-10 touch-pan-y bg-[#12180e] bg-[radial-gradient(ellipse_100%_70%_at_50%_-5%,rgba(72,92,48,0.45)_0%,transparent_55%),linear-gradient(180deg,#1a2212_0%,#0f140c_50%,#1a2212_100%)]'
			data-testid='wrapped-page'>
			<header className='max-w-xl mx-auto w-full mb-6 shrink-0 relative pr-14 sm:pr-24'>
				<Link
					href={profileExitHref}
					data-testid='wrapped-exit-profile'
					className='absolute right-0 top-0 z-10 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/30 px-2.5 py-2 text-sm text-white/90 hover:border-[#E8C547]/50 hover:text-[#E8C547] transition-colors'
					prefetch={false}>
					<XMarkIcon className='w-5 h-5 shrink-0' aria-hidden />
					<span className='hidden sm:inline'>{profileExitLabel}</span>
				</Link>
				<div className='flex items-center justify-center gap-3 md:gap-4'>
					<Image
						src='/icons/icon-96x96.png'
						alt='Dorkinians FC'
						width={44}
						height={44}
						priority={featureFlags.wrappedPriorityLogos}
						fetchPriority={featureFlags.wrappedPriorityLogos ? "high" : "auto"}
						className='rounded-full shrink-0 ring-2 ring-[#E8C547]/30'
					/>
					<div className='text-left min-w-0'>
						<p className='text-xs text-[#E8C547]/90 uppercase tracking-widest font-semibold'>
							{wrappedTitle}
						</p>
						<h1 className='text-xl md:text-2xl font-bold text-white mt-1'>{data.playerName}</h1>
					</div>
				</div>
			</header>

			<div className='flex justify-center gap-2 mb-6 flex-wrap shrink-0'>
				{slideIds.map((id, i) => (
					<button
						key={id}
						type='button'
						aria-label={`Go to slide ${i + 1}`}
						data-testid={`wrapped-dot-${id}`}
						onClick={() => setIndex(i)}
						className={`h-2.5 w-2.5 rounded-full transition-colors ${i === index ? "bg-[#E8C547]" : "bg-white/25"}`}
					/>
				))}
			</div>

			<div className={`flex-1 flex flex-col min-h-0 max-w-2xl mx-auto w-full min-w-0 relative ${motionOn ? "" : "overflow-x-hidden overflow-y-hidden"}`}>
				<div className={`relative w-full min-h-0 flex-1 flex flex-col ${motionOn ? "" : "overflow-hidden"}`}>
					<AnimatePresence mode='wait' custom={travel.dir}>
						<motion.div
							key={currentSlideId}
							{...(motionOn
								? { variants: THROW, custom: travel.dir, initial: "in", animate: "rest", exit: "out" }
								: { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } })}
							className='w-full min-h-0 flex-1 flex flex-col overflow-hidden'
							onPointerDown={onPointerDownSwipe}
							onPointerUp={onPointerUpSwipe}
							onPointerCancel={onPointerCancelSwipe}
							onTouchStart={onTouchStartSwipe}
							onTouchEnd={onTouchEndSwipe}
							data-testid='wrapped-slide-swipe-area'>
							<SlideFrame
								slideRef={slideRef}
								playerName={data.playerName}
								seasonLabel={isCalendar ? `Calendar ${data.season}` : data.season}
								showShareHeader={isCapturingShare}
								timerPct={timerPct}
								showTimer={showTimer}
								speedControl={
									speedOn ? (
										<div className='wp-speed'>
											<div role='group' aria-label='How fast the slides move on' data-testid='wrapped-speed'>
												{(["slow", "normal", "fast"] as const).map((s) => (
													<button key={s} type='button' aria-pressed={speed === s} onClick={() => changeSpeed(s)}>
														{s[0].toUpperCase() + s.slice(1)}
													</button>
												))}
											</div>
										</div>
									) : undefined
								}
								footerControls={wrappedNavControls}
								topRight={
									currentSlideId === 10 ? (
										<img
											src='/icons/veo.svg'
											alt='Veo'
											className='h-7 w-auto opacity-95 brightness-0 invert md:h-8'
										/>
									) : undefined
								}>
								{matchday ? (
									<div key={deferredData || !loadingDeferred ? "all" : "first"} className='wm' data-wm={!motionOn || travel.finished ? "still" : isPaused || opening ? "paused" : "play"}>
										{renderSlide()}
									</div>
								) : (
									renderSlide()
								)}
							</SlideFrame>
						</motion.div>
					</AnimatePresence>
				</div>
			</div>

			{motionOn && currentSlideId === 9 && data.wrappedUrl && !loadingDeferred ? <FinaleTakeover key={travel.index} stats={finaleStats} title={isCalendar ? `Your ${data.season}` : `Your ${data.season} season`} /> : null}

			{opening ? <WrappedOpening period={data.season} calendar={isCalendar} firstName={data.playerName.split(" ")[0]} onDone={() => setOpening(false)} /> : null}

			{shareOpen ? (
				<div
					className='fixed inset-0 z-[400] flex items-center justify-center bg-black/70 p-4'
					role='dialog'
					aria-modal='true'
					aria-label='Share options'
					data-testid='wrapped-share-modal'
					onClick={() => setShareOpen(false)}>
					<div
						className='w-full max-w-sm rounded-xl border border-white/15 bg-[#1a2210] p-5 shadow-2xl'
						onClick={(e) => e.stopPropagation()}>
						<p className='text-white font-semibold mb-4'>Share</p>
						<div className='flex flex-col gap-2'>
							<button
								type='button'
								className='rounded-lg bg-[#E8C547] text-black font-medium py-2.5 px-3 text-sm'
								data-testid='wrapped-share-season'
								onClick={() => {
									setShareOpen(false);
									void shareSeasonWrapped();
								}}>
								{isCalendar ? "Share calendar wrapped" : "Share season wrapped"}
							</button>
							<button
								type='button'
								className='rounded-lg border border-white/20 text-white py-2.5 px-3 text-sm font-medium hover:bg-white/10'
								data-testid='wrapped-share-slide'
								onClick={() => {
									setShareOpen(false);
									void captureAndShareSlide();
								}}>
								Share this slide
							</button>
							<button
								type='button'
								className='mt-2 text-sm text-white/70 underline'
								data-testid='wrapped-share-close'
								onClick={() => setShareOpen(false)}>
								Close
							</button>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
	}
}
