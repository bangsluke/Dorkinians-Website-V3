"use client";

import { BadgesSketch, ListSketch, Sketch } from "@/components/skeletons/Sketches";
import SeasonShelf from "@/components/motion/SeasonShelf";
import StatTiles from "@/components/motion/StatTiles";
import RollingNumber from "@/components/motion/RollingNumber";
import Image from "next/image";
import Link from "next/link";
import Reveal from "@/components/motion/Reveal";
import GoldTicket from "@/components/motion/GoldTicket";
import { useMatchday } from "@/lib/motion/preference";
import { statIconSrc } from "@/lib/motion/statIcons";
import dynamic from "next/dynamic";
import { useAppRouter } from "@/lib/hooks/useAppRouter";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useKeepInViewport } from "@/lib/hooks/useKeepInViewport";
import { useNavigationStore } from "@/lib/stores/navigation";
import Skeleton from "@/components/skeletons/Bone";
import ProfilePageSkeleton from "@/components/profile/ProfilePageSkeleton";
import { profileSlugToPlayerName, properName } from "@/lib/profile/slug";
import { generatePageCacheKey } from "@/lib/utils/pageCache";
import { pickDefaultCalendarYear, wrappedFriendliesQuery } from "@/lib/wrapped/periodFilter";
import ShareStatsButton, { ShareStatsDialogHost } from "@/components/stats/share/ShareStatsButton";
import { ALL_GAMES_FILTERS } from "@/lib/share/cards";
import { useFeatureRelease } from "@/lib/features/appVersionGate";
import { isCalendarWrappedPromoMonth, isSeasonWrappedPromoMonth } from "@/lib/wrapped/seasonWrappedPromo";
import { playerNameToWrappedSlug } from "@/lib/wrapped/slug";
import type { PlayerData } from "@/lib/stores/navigation";
import type { EarnedBadgeRow, ProgressRow } from "@/components/stats/PlayerBadgeMilestoneGrid";
import { HoverTooltip } from "@/components/ui/Tooltip";
import PlayerPhoto from "@/components/ui/PlayerPhoto";
import { featureFlags } from "@/config-and-release/config";

const PlayerBadgeMilestoneGrid = dynamic(() => import("@/components/stats/PlayerBadgeMilestoneGrid"), {
	ssr: false,
});

type BadgePayload = {
	playerName: string;
	totalBadges: number;
	highestBadgeTier: string | null;
	earned: EarnedBadgeRow[];
	progress: ProgressRow[];
	achieverCountsByBadgeKey?: Record<string, number>;
	tierCountsByBadgeKey?: Record<string, Record<string, number>>;
	milestoneValuesByBadgeKey?: Record<string, number>;
	milestoneLeadersByBadgeKey?: Record<string, { playerName: string; value: number }>;
};

type PlayerProfileCachePayload = {
	playerData: PlayerData | null;
	badgePayload: BadgePayload | null;
	wrappedSeasons: string[];
	wrappedSelectedSeason: string | null;
	wrappedDefaultSeason: string | null;
	/** Optional: older cached payloads predate Calendar Wrapped. */
	wrappedYears?: string[];
};

type InitialWrappedMeta = {
	seasons: string[];
	selectedSeason: string | null;
	defaultSeason: string | null;
	years?: string[];
};

function isPlayerProfileCachePayload(value: unknown): value is PlayerProfileCachePayload {
	if (!value || typeof value !== "object") return false;
	const record = value as Record<string, unknown>;
	return (
		Array.isArray(record.wrappedSeasons) &&
		"playerData" in record &&
		"badgePayload" in record &&
		"wrappedSelectedSeason" in record &&
		"wrappedDefaultSeason" in record
	);
}

export default function PlayerProfileView({
	playerSlug,
	initialHeadlineData,
	initialWrappedMeta,
}: {
	playerSlug: string;
	initialHeadlineData?: PlayerData | null;
	initialWrappedMeta?: InitialWrappedMeta | null;
}) {
	const router = useAppRouter();
	const enterEditMode = useNavigationStore((s) => s.enterEditMode);
	const setMainPage = useNavigationStore((s) => s.setMainPage);
	const getCachedPageData = useNavigationStore((s) => s.getCachedPageData);
	const setCachedPageData = useNavigationStore((s) => s.setCachedPageData);
	const playerName = useMemo(() => profileSlugToPlayerName(playerSlug), [playerSlug]);
	const wrappedSlug = useMemo(() => {
		if (!playerName) return null;
		return playerNameToWrappedSlug(playerName);
	}, [playerName]);
	const profileCacheKey = useMemo(() => {
		if (!playerName) return null;
		return generatePageCacheKey("stats", "player-stats", "player-profile", { playerName });
	}, [playerName]);
	const cachedProfilePayload = useMemo(() => {
		if (!profileCacheKey) return null;
		const cached = getCachedPageData(profileCacheKey);
		if (!cached) return null;
		return isPlayerProfileCachePayload(cached.data) ? cached.data : null;
	}, [profileCacheKey, getCachedPageData]);

	const handleEditPlayerClick = useCallback(() => {
		enterEditMode();
		setMainPage("home");
		router.push("/");
	}, [enterEditMode, setMainPage, router]);

	const [playerData, setPlayerData] = useState<PlayerData | null>(
		() => cachedProfilePayload?.playerData ?? initialHeadlineData ?? null,
	);
	const [badgePayload, setBadgePayload] = useState<BadgePayload | null>(() => cachedProfilePayload?.badgePayload ?? null);
	const [wrappedSeasons, setWrappedSeasons] = useState<string[]>(
		() => cachedProfilePayload?.wrappedSeasons ?? initialWrappedMeta?.seasons ?? [],
	);
	const [wrappedSelectedSeason, setWrappedSelectedSeason] = useState<string | null>(
		() => cachedProfilePayload?.wrappedSelectedSeason ?? initialWrappedMeta?.selectedSeason ?? null,
	);
	const [seasonPickerOpen, setSeasonPickerOpen] = useState(false);
	const [seasonMenuPos, setSeasonMenuPos] = useState<{ top: number; left: number } | null>(null);
	const [pastSeasonsOpen, setPastSeasonsOpen] = useState(false);
	const [pastSeasonsMenuPos, setPastSeasonsMenuPos] = useState<{ top: number; left: number } | null>(null);
	const seasonTriggerRef = useRef<HTMLButtonElement>(null);
	const seasonDropdownRef = useRef<HTMLDivElement>(null);
	const pastSeasonsTriggerRef = useRef<HTMLButtonElement>(null);
	const pastSeasonsDropdownRef = useRef<HTMLDivElement>(null);
	// Both menus open above their button when there is no room below, and stay inside the screen edges.
	useKeepInViewport(pastSeasonsDropdownRef, pastSeasonsOpen && pastSeasonsMenuPos !== null, {
		anchorRef: pastSeasonsTriggerRef,
		positionKey: pastSeasonsMenuPos,
	});
	useKeepInViewport(seasonDropdownRef, seasonMenuPos !== null, { anchorRef: seasonTriggerRef, positionKey: seasonMenuPos });
	const [wrappedDefaultSeason, setWrappedDefaultSeason] = useState<string | null>(
		() => cachedProfilePayload?.wrappedDefaultSeason ?? initialWrappedMeta?.defaultSeason ?? null,
	);
	const [isLoading, setIsLoading] = useState(() => !cachedProfilePayload && !initialHeadlineData);
	const [isLoadingBadges, setIsLoadingBadges] = useState(false);
	const [error, setError] = useState<string | null>(null);
	/** Bumped by the error block's Try again button to re-run the profile load effect. */
	const [loadAttempt, setLoadAttempt] = useState(0);
	const [seasonWrappedPromoActive, setSeasonWrappedPromoActive] = useState(() => isSeasonWrappedPromoMonth(new Date()));
	const [calendarWrappedPromoActive, setCalendarWrappedPromoActive] = useState(() =>
		isCalendarWrappedPromoMonth(new Date()),
	);
	const [wrappedYears, setWrappedYears] = useState<string[]>(
		() => cachedProfilePayload?.wrappedYears ?? initialWrappedMeta?.years ?? [],
	);

	const updateSeasonMenuPosition = useCallback(() => {
		const btn = seasonTriggerRef.current;
		if (!btn) return;
		const r = btn.getBoundingClientRect();
		const isMobile = window.innerWidth < 640;
		setSeasonMenuPos({ top: r.bottom + 8, left: isMobile ? window.innerWidth / 2 : r.left + r.width / 2 });
	}, []);

	useLayoutEffect(() => {
		if (!seasonPickerOpen) {
			setSeasonMenuPos(null);
			return;
		}
		updateSeasonMenuPosition();
		const btn = seasonTriggerRef.current;
		const ro = btn ? new ResizeObserver(() => updateSeasonMenuPosition()) : null;
		if (btn) ro?.observe(btn);
		window.addEventListener("scroll", updateSeasonMenuPosition, true);
		window.addEventListener("resize", updateSeasonMenuPosition);
		return () => {
			ro?.disconnect();
			window.removeEventListener("scroll", updateSeasonMenuPosition, true);
			window.removeEventListener("resize", updateSeasonMenuPosition);
		};
	}, [seasonPickerOpen, updateSeasonMenuPosition]);

	useEffect(() => {
		if (!seasonPickerOpen) return;
		const close = (e: MouseEvent) => {
			const t = e.target as Node;
			if (seasonTriggerRef.current?.contains(t)) return;
			if (seasonDropdownRef.current?.contains(t)) return;
			setSeasonPickerOpen(false);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setSeasonPickerOpen(false);
		};
		document.addEventListener("mousedown", close);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", close);
			document.removeEventListener("keydown", onKey);
		};
	}, [seasonPickerOpen]);

	const updatePastSeasonsMenuPosition = useCallback(() => {
		const btn = pastSeasonsTriggerRef.current;
		if (!btn) return;
		const r = btn.getBoundingClientRect();
		setPastSeasonsMenuPos({ top: r.bottom + 8, left: r.left });
	}, []);

	useLayoutEffect(() => {
		if (!pastSeasonsOpen) {
			setPastSeasonsMenuPos(null);
			return;
		}
		updatePastSeasonsMenuPosition();
		window.addEventListener("scroll", updatePastSeasonsMenuPosition, true);
		window.addEventListener("resize", updatePastSeasonsMenuPosition);
		return () => {
			window.removeEventListener("scroll", updatePastSeasonsMenuPosition, true);
			window.removeEventListener("resize", updatePastSeasonsMenuPosition);
		};
	}, [pastSeasonsOpen, updatePastSeasonsMenuPosition]);

	useEffect(() => {
		if (!pastSeasonsOpen) return;
		const close = (e: MouseEvent) => {
			const t = e.target as Node;
			if (pastSeasonsTriggerRef.current?.contains(t)) return;
			if (pastSeasonsDropdownRef.current?.contains(t)) return;
			setPastSeasonsOpen(false);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setPastSeasonsOpen(false);
		};
		document.addEventListener("mousedown", close);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", close);
			document.removeEventListener("keydown", onKey);
		};
	}, [pastSeasonsOpen]);

	const matchday = useMatchday();
	// The address holds the name in small letters. Everything is looked up by that; people see it written properly.
	const displayName = !matchday || !playerName ? playerName : properName(playerData?.playerName?.toLowerCase() === playerName.toLowerCase() ? playerData.playerName : playerName);
	const friendliesToggleReleased = useFeatureRelease("wrappedFriendliesToggle");
	const [includeWrappedFriendlies, setIncludeWrappedFriendlies] = useState(false);
	const withWrappedFriendlies = useCallback(
		(href: string): string => {
			const q = wrappedFriendliesQuery(friendliesToggleReleased && includeWrappedFriendlies);
			if (!q) return href;
			return `${href}${href.includes("?") ? "&" : "?"}${q}`;
		},
		[friendliesToggleReleased, includeWrappedFriendlies],
	);

	const openWrappedHref = useMemo(() => {
		if (!wrappedSlug) return null;
		const base = `/wrapped/${wrappedSlug}`;
		if (!wrappedSelectedSeason || wrappedSeasons.length <= 1) return withWrappedFriendlies(base);
		return withWrappedFriendlies(`${base}?season=${encodeURIComponent(wrappedSelectedSeason)}`);
	}, [wrappedSlug, wrappedSelectedSeason, wrappedSeasons.length, withWrappedFriendlies]);

	/** December promo: current calendar year if the player has apps in it, else their newest year. */
	const calendarWrappedYear = useMemo(
		() => pickDefaultCalendarYear(wrappedYears) ?? String(new Date().getFullYear()),
		[wrappedYears],
	);
	const calendarWrappedHref = useMemo(() => {
		if (!wrappedSlug) return null;
		return withWrappedFriendlies(`/wrapped/${wrappedSlug}?year=${encodeURIComponent(calendarWrappedYear)}`);
	}, [wrappedSlug, calendarWrappedYear, withWrappedFriendlies]);

	const pastWrappedSeasons = useMemo(() => {
		const cur = wrappedDefaultSeason ?? wrappedSelectedSeason;
		if (!cur) return wrappedSeasons.filter(() => true);
		return wrappedSeasons.filter((s) => s !== cur);
	}, [wrappedSeasons, wrappedDefaultSeason, wrappedSelectedSeason]);

	useEffect(() => {
		let cancelled = false;
		const promo = isSeasonWrappedPromoMonth(new Date());
		setSeasonWrappedPromoActive(promo);
		setCalendarWrappedPromoActive(isCalendarWrappedPromoMonth(new Date()));

		if (!playerName) {
			setError("Invalid player profile link.");
			setIsLoading(false);
			setIsLoadingBadges(false);
			return () => {
				cancelled = true;
			};
		}

		if (cachedProfilePayload) {
			setPlayerData(cachedProfilePayload.playerData ?? null);
			setBadgePayload(cachedProfilePayload.badgePayload ?? null);
			setWrappedSeasons(cachedProfilePayload.wrappedSeasons);
			setWrappedSelectedSeason(cachedProfilePayload.wrappedSelectedSeason ?? null);
			setWrappedDefaultSeason(cachedProfilePayload.wrappedDefaultSeason ?? null);
			setWrappedYears(cachedProfilePayload.wrappedYears ?? []);
			setError(null);
			setIsLoading(false);
			setIsLoadingBadges(false);
			return () => {
				cancelled = true;
			};
		}

		if (initialHeadlineData) {
			setPlayerData(initialHeadlineData);
			setIsLoading(false);
		}
		if (initialWrappedMeta) {
			setWrappedSeasons(initialWrappedMeta.seasons);
			setWrappedSelectedSeason(initialWrappedMeta.selectedSeason);
			setWrappedDefaultSeason(initialWrappedMeta.defaultSeason);
			setWrappedYears(initialWrappedMeta.years ?? []);
		}

		const load = async () => {
			setIsLoading(!initialHeadlineData);
			setError(null);
			setIsLoadingBadges(featureFlags.achievementBadges);
			setBadgePayload(null);
			if (!initialWrappedMeta) {
				setWrappedSeasons([]);
				setWrappedSelectedSeason(null);
				setWrappedDefaultSeason(null);
				setWrappedYears([]);
			}
			const cacheDraft: PlayerProfileCachePayload = {
				playerData: null,
				badgePayload: null,
				wrappedSeasons: [],
				wrappedSelectedSeason: null,
				wrappedDefaultSeason: null,
				wrappedYears: [],
			};
			const persistProfileCache = () => {
				if (!profileCacheKey) return;
				setCachedPageData(profileCacheKey, cacheDraft);
			};
			if (initialHeadlineData) {
				cacheDraft.playerData = initialHeadlineData;
				persistProfileCache();
			}
			if (initialWrappedMeta) {
				cacheDraft.wrappedSeasons = initialWrappedMeta.seasons;
				cacheDraft.wrappedSelectedSeason = initialWrappedMeta.selectedSeason;
				cacheDraft.wrappedDefaultSeason = initialWrappedMeta.defaultSeason;
				cacheDraft.wrappedYears = initialWrappedMeta.years ?? [];
				persistProfileCache();
			}
			try {
				const playerPromise = initialHeadlineData
					? Promise.resolve(initialHeadlineData)
					: (async () => {
							const playerRes = await fetch(`/api/player-data?playerName=${encodeURIComponent(playerName)}&profileHeadline=1`);
							if (!playerRes.ok) {
								throw new Error("Could not load player profile data.");
							}
							const playerJson = (await playerRes.json()) as { playerData?: PlayerData };
							return playerJson.playerData ?? null;
						})();
				const wrappedPromise =
					featureFlags.seasonWrapped && wrappedSlug
						? initialWrappedMeta
							? Promise.resolve({
									seasons: initialWrappedMeta.seasons,
									selectedSeason: initialWrappedMeta.selectedSeason,
									years: initialWrappedMeta.years ?? [],
								})
							: (async () => {
									const wrappedRes = await fetch(`/api/wrapped/${encodeURIComponent(wrappedSlug)}?meta=1`);
									if (!wrappedRes.ok) {
										return { seasons: [], selectedSeason: null as string | null, years: [] as string[] };
									}
									const wj = (await wrappedRes.json()) as {
										seasonsAvailable?: string[];
										yearsAvailable?: string[];
										season?: string;
									};
									const seasons = Array.isArray(wj.seasonsAvailable) ? wj.seasonsAvailable : [];
									const season = typeof wj.season === "string" ? wj.season : null;
									const years = Array.isArray(wj.yearsAvailable) ? wj.yearsAvailable : [];
									return { seasons, selectedSeason: season ?? seasons[0] ?? null, years };
								})()
						: Promise.resolve({ seasons: [], selectedSeason: null as string | null, years: [] as string[] });
				const badgesPromise = featureFlags.achievementBadges
					? (async () => {
							const badgesRes = await fetch(`/api/player-badges?playerName=${encodeURIComponent(playerName)}`);
							if (!badgesRes.ok) throw new Error("Could not load badge data.");
							return (await badgesRes.json()) as BadgePayload;
						})()
					: Promise.resolve(null);

				const [nextPlayerData, wrappedResult, badgesResult] = await Promise.allSettled([
					playerPromise,
					wrappedPromise,
					badgesPromise,
				]);

				if (nextPlayerData.status === "rejected") {
					throw nextPlayerData.reason instanceof Error
						? nextPlayerData.reason
						: new Error("Could not load player profile data.");
				}

				cacheDraft.playerData = nextPlayerData.value;
				if (!cancelled) {
					setPlayerData(nextPlayerData.value);
				}
				persistProfileCache();

				if (wrappedResult.status === "fulfilled") {
					cacheDraft.wrappedSeasons = wrappedResult.value.seasons;
					cacheDraft.wrappedSelectedSeason = wrappedResult.value.selectedSeason;
					cacheDraft.wrappedDefaultSeason = wrappedResult.value.selectedSeason;
					cacheDraft.wrappedYears = wrappedResult.value.years;
					if (!cancelled) {
						setWrappedSeasons(wrappedResult.value.seasons);
						setWrappedSelectedSeason(wrappedResult.value.selectedSeason);
						setWrappedDefaultSeason(wrappedResult.value.selectedSeason);
						setWrappedYears(wrappedResult.value.years);
					}
				}

				if (featureFlags.achievementBadges) {
					if (badgesResult.status === "fulfilled" && badgesResult.value) {
						cacheDraft.badgePayload = badgesResult.value;
						if (!cancelled) {
							setBadgePayload(badgesResult.value);
						}
					} else {
						const fallbackBadgePayload: BadgePayload = {
							playerName,
							totalBadges: 0,
							highestBadgeTier: null,
							earned: [],
							progress: [],
						};
						cacheDraft.badgePayload = fallbackBadgePayload;
						if (!cancelled) {
							setBadgePayload(fallbackBadgePayload);
						}
					}
					if (!cancelled) {
						setIsLoadingBadges(false);
					}
					persistProfileCache();
				} else if (!cancelled) {
					setIsLoadingBadges(false);
					cacheDraft.badgePayload = null;
					persistProfileCache();
				}
			} catch (e) {
				if (!cancelled) {
					setError(e instanceof Error ? e.message : "Failed to load profile.");
				}
			} finally {
				if (!cancelled) {
					setIsLoading(false);
				}
			}
		};

		load();
		return () => {
			cancelled = true;
		};
	}, [
		cachedProfilePayload,
		initialHeadlineData,
		initialWrappedMeta,
		loadAttempt,
		playerName,
		profileCacheKey,
		setCachedPageData,
		wrappedSlug,
	]);

	const showPastWrappedFooter =
		featureFlags.seasonWrapped &&
		!seasonWrappedPromoActive &&
		Boolean(wrappedSlug) &&
		pastWrappedSeasons.length > 0;

	const showSeasonWrappedPromoBlock = featureFlags.seasonWrapped && seasonWrappedPromoActive;
	const showWrappedPromoContent = showSeasonWrappedPromoBlock && wrappedSelectedSeason !== null;

	const showCalendarWrappedPromoBlock =
		featureFlags.seasonWrapped &&
		calendarWrappedPromoActive &&
		Boolean(calendarWrappedHref) &&
		(wrappedYears.length > 0 || wrappedSeasons.length > 0);
	const promoPrefetchHref = showCalendarWrappedPromoBlock ? calendarWrappedHref : openWrappedHref;

	useEffect(() => {
		if (!promoPrefetchHref || !featureFlags.seasonWrapped) return;
		void router.prefetch(promoPrefetchHref);
	}, [featureFlags.seasonWrapped, promoPrefetchHref, router]);

	return (
		<div className='h-full min-h-[70vh] px-4 py-6 md:px-8 md:py-8' data-testid='player-profile-page'>
			<div
				className={`mx-auto w-full max-w-5xl space-y-4 ${showPastWrappedFooter ? "" : "pb-6 md:pb-8"}`}>
				<div className='flex flex-col items-center justify-center text-center gap-2'>
					<div className='flex items-center justify-center space-x-2 md:space-x-3'>
						<h1 className='page-title text-xl md:text-2xl font-semibold text-dorkinians-yellow'>
							Profile{displayName ? ` - ${displayName}` : ""}
						</h1>
						{playerName ? (
							<HoverTooltip content='Edit player selection'>
								<button
									type='button'
									data-testid='player-profile-edit-player-button'
									onClick={handleEditPlayerClick}
									className='p-1.5 md:p-2 text-yellow-300 hover:text-yellow-200 hover:bg-yellow-400/10 rounded-full transition-colors shrink-0'
									aria-label='Edit player selection'>
									<svg className='h-4 w-4 md:h-5 md:w-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
										<path
											strokeLinecap='round'
											strokeLinejoin='round'
											strokeWidth={2}
											d='M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'
										/>
									</svg>
								</button>
							</HoverTooltip>
						) : null}
					</div>
					{matchday ? (
						<Reveal playKey={`ring:${playerName}`} length={1500} className='sc-halo'>
							<PlayerPhoto playerName={playerName} size={140} priority />
							<svg viewBox='0 0 162 162' aria-hidden='true'>
								<circle cx='81' cy='81' r='76' pathLength={1} />
							</svg>
						</Reveal>
					) : (
						<PlayerPhoto playerName={playerName} size={140} priority />
					)}
				</div>

				{isLoading ? (
					<ProfilePageSkeleton />
				) : error ? (
					<div
						className='rounded-lg bg-white/10 backdrop-blur-sm p-4 text-red-200 flex flex-col items-start gap-3'
						data-testid='player-profile-error'>
						<p>{error}</p>
						{playerName ? (
							<button
								type='button'
								data-testid='player-profile-retry-button'
								onClick={() => setLoadAttempt((n) => n + 1)}
								className='px-3 py-1.5 text-sm font-medium text-yellow-300 hover:text-yellow-200 border border-yellow-400/40 hover:bg-yellow-400/10 rounded-md transition-colors'>
								Try again
							</button>
						) : null}
					</div>
				) : (
					<>
						{showCalendarWrappedPromoBlock && calendarWrappedHref ? (
							<div
								id='player-profile-calendar-wrapped'
								data-testid='player-profile-calendar-wrapped'
								className={matchday ? WRAPPED_BOX_TICKET : WRAPPED_BOX}>
								{matchday ? <GoldTicket href={calendarWrappedHref} label={String(calendarWrappedYear)} name={`Open ${calendarWrappedYear} Wrapped`} data-testid='player-profile-calendar-wrapped-link' /> : null}
								<div className='flex flex-row items-start justify-center gap-4 md:gap-5 flex-wrap'>
									<div className='text-left min-w-0 flex-1 max-w-md'>
										<h3 className='text-dorkinians-yellow font-semibold text-base md:text-lg drop-shadow-sm'>
											{calendarWrappedYear} Wrapped
										</h3>
										<p className='mt-1 text-white/90 text-sm leading-relaxed'>
											View {displayName ? <span className='font-medium text-white'>{displayName}</span> : null}
											{playerName ? "’s " : null}
											<span className='font-medium text-white'>{calendarWrappedYear} </span>
											story: every game from January to December.
										</p>
									</div>
									<Image
										src='/icons/icon-96x96.png'
										alt='Dorkinians FC'
										width={48}
										height={48}
										priority={featureFlags.wrappedPriorityLogos}
										fetchPriority={featureFlags.wrappedPriorityLogos ? "high" : "auto"}
										className='rounded-full shrink-0 ring-2 ring-[#E8C547]/40'
									/>
								</div>
								<div className='text-center mt-4'>
									{matchday ? null : (
									<Link
										href={calendarWrappedHref}
										data-testid='player-profile-calendar-wrapped-link'
										className='inline-block text-[#E8C547] text-sm font-semibold hover:underline'>
										Open {calendarWrappedYear} Wrapped →
									</Link>
									)}
									{friendliesToggleReleased ? (
										<WrappedFriendliesCheckbox
											checked={includeWrappedFriendlies}
											onChange={setIncludeWrappedFriendlies}
											testId='player-profile-calendar-wrapped-friendlies'
										/>
									) : null}
								</div>
							</div>
						) : null}
						{showSeasonWrappedPromoBlock ? (
						!showWrappedPromoContent ? (
							<div
								className='rounded-xl border-2 border-[#E8C547]/60 bg-gradient-to-br from-[#E8C547]/25 via-[#E8C547]/15 to-[#b8941f]/12 p-4 md:p-5 shadow-md ring-1 ring-inset ring-[#E8C547]/25'
								data-testid='player-profile-season-wrapped-loading'>
								<h3 className='text-dorkinians-yellow font-semibold text-base md:text-lg'>Season Wrapped</h3>
								<Sketch as={<ListSketch count={2} />} old={<p className='mt-2 text-white/75 text-sm'>Loading season options…</p>} />
							</div>
						) : (
						<div
							id='player-profile-season-wrapped'
							data-testid='player-profile-season-wrapped'
							className={matchday ? WRAPPED_BOX_TICKET : WRAPPED_BOX}>
							{matchday && openWrappedHref ? <GoldTicket href={openWrappedHref} label={wrappedSelectedSeason ?? "Season"} name={`Open Season Wrapped ${wrappedSelectedSeason ?? ""}`.trim()} data-testid='player-profile-season-wrapped-link' /> : null}
							<div className='flex flex-row items-start justify-center gap-4 md:gap-5 flex-wrap'>
								<div className='text-left min-w-0 flex-1 max-w-md'>
									<h3 className='text-dorkinians-yellow font-semibold text-base md:text-lg drop-shadow-sm'>
										Season Wrapped
									</h3>
									<p className='mt-1 text-white/90 text-sm leading-relaxed'>
										View {displayName ? <span className='font-medium text-white'>{displayName}</span> : null}
										{playerName ? "’s " : null}
										{wrappedSelectedSeason ? (
											<span className='font-medium text-white'>{wrappedSelectedSeason} </span>
										) : null}
										story.
										{wrappedSeasons.length > 1 && wrappedSelectedSeason ? (
											<>
												{" "}
												<button
													ref={seasonTriggerRef}
													type='button'
													data-testid='player-profile-see-other-seasons'
													onClick={() => {
														setSeasonPickerOpen((o) => {
															const next = !o;
															if (next) {
																const btn = seasonTriggerRef.current;
																if (btn) {
																	const r = btn.getBoundingClientRect();
															const isMobile = window.innerWidth < 640;
																	setSeasonMenuPos({
																		top: r.bottom + 8,
																left: isMobile ? window.innerWidth / 2 : r.left + r.width / 2,
																	});
																}
															} else {
																setSeasonMenuPos(null);
															}
															return next;
														});
													}}
													className='inline p-0 align-baseline text-sm font-medium text-[#E8C547] underline decoration-[#E8C547]/90 underline-offset-2 hover:text-white hover:decoration-white bg-transparent border-0 cursor-pointer'>
													See other seasons
												</button>
											</>
										) : null}
									</p>
								</div>
								<Image
									src='/icons/icon-96x96.png'
									alt='Dorkinians FC'
									width={48}
									height={48}
									priority={featureFlags.wrappedPriorityLogos}
									fetchPriority={featureFlags.wrappedPriorityLogos ? "high" : "auto"}
									className='rounded-full shrink-0 ring-2 ring-[#E8C547]/40'
								/>
							</div>
							{seasonPickerOpen && seasonMenuPos && typeof document !== "undefined"
								? createPortal(
										<div
											ref={seasonDropdownRef}
											data-testid='player-profile-wrapped-season-picker'
											className='fixed z-[300] min-w-[13rem] max-h-[min(50vh,20rem)] overflow-y-auto rounded-xl border-2 border-[#E8C547]/70 bg-[#0f140c] py-2 shadow-[0_16px_48px_rgba(0,0,0,0.75)] ring-1 ring-[#E8C547]/40'
											style={{
												top: seasonMenuPos.top,
												left: seasonMenuPos.left,
												transform: "translateX(-50%)",
											}}
											role='listbox'
											aria-label='Choose season'>
											{wrappedSeasons.map((s) => (
												<button
													key={s}
													type='button'
													role='option'
													aria-selected={s === wrappedSelectedSeason}
													data-season={s}
													className={`w-full px-4 py-2.5 text-left text-sm transition-colors ${
														s === wrappedSelectedSeason
															? "bg-[#E8C547]/25 text-dorkinians-yellow font-semibold"
															: "text-white/95 hover:bg-white/12"
													}`}
													onClick={() => {
														setWrappedSelectedSeason(s);
														setSeasonPickerOpen(false);
														if (wrappedSlug) {
															router.push(withWrappedFriendlies(`/wrapped/${wrappedSlug}?season=${encodeURIComponent(s)}`));
														}
													}}>
													{s}
												</button>
											))}
										</div>,
										document.body,
									)
								: null}
							{openWrappedHref ? (
								<div className='text-center mt-4'>
									{matchday ? null : (
									<Link
										href={openWrappedHref}
										className='inline-block text-[#E8C547] text-sm font-semibold hover:underline'>
										Open Season Wrapped
										{wrappedSelectedSeason ? ` ${wrappedSelectedSeason}` : ""} →
									</Link>
									)}
									{friendliesToggleReleased ? (
										<WrappedFriendliesCheckbox
											checked={includeWrappedFriendlies}
											onChange={setIncludeWrappedFriendlies}
											testId='player-profile-season-wrapped-friendlies'
										/>
									) : null}
								</div>
							) : null}
						</div>
						)
						) : null}

						<div
							className='relative z-10 rounded-lg bg-white/10 backdrop-blur-sm p-4'
							data-testid='player-profile-headline-stats'>
							<h3 className='section-title text-white font-semibold text-sm md:text-base'>Headline Stats</h3>
							<StatTiles playKey={`profile:${playerName}:${playerData?.appearances}`} className='mt-3 grid grid-cols-2 md:grid-cols-4 gap-2'>
								<HeadlineStat icon='Appearance-Icon' label={matchday ? "Apps" : "Appearances"} value={playerData?.appearances ?? 0} />
								<HeadlineStat icon='Goals-Icon' label='Goals' value={playerData?.allGoalsScored ?? 0} />
								<HeadlineStat icon='Assists-Icon' label='Assists' value={playerData?.assists ?? 0} />
								<HeadlineStat icon='Minutes-Icon' label={matchday ? "Mins" : "Minutes"} value={playerData?.minutes ?? 0} />
								<HeadlineStat icon='MoM-Icon' label='MoM' value={playerData?.mom ?? 0} />
								<HeadlineStat icon='FantasyPoints-Icon' label={matchday ? "Fantasy pts" : "Fantasy points"} value={playerData?.fantasyPoints ?? 0} />
								<HeadlineStat icon='MoM-Icon' stat='PlayerAvgMatchRating' label={matchday ? "Avg Rtg" : "Avg rating"} value={playerData?.averageMatchRating ?? "-"} />
								<HeadlineStat icon='NumberTeamsPlayedFor-Icon' label={matchday ? "Teams" : "Teams played for"} value={playerData?.numberTeamsPlayedFor ?? 0} />
							</StatTiles>
						</div>

						{playerName ? (
							<div className='flex justify-center'>
								<ShareStatsButton name={playerName} filters={ALL_GAMES_FILTERS} />
								<ShareStatsDialogHost />
							</div>
						) : null}

						{featureFlags.achievementBadges ? (
							<div
								id='player-profile-milestone-badges'
								data-testid='player-profile-milestones'
								className='rounded-lg bg-white/10 backdrop-blur-sm p-4'>
								<h3 className='section-title text-white font-semibold text-sm md:text-base'>Achievement Badges</h3>
								{isLoadingBadges ? (
									<Sketch as={<BadgesSketch />} old={<>
										<div className='mt-3 rounded-xl border border-white/10 bg-black/15 p-3 mb-3'>
											<div className='flex items-center justify-between mb-2'>
												<Skeleton height={16} width={110} />
												<Skeleton height={16} width={44} />
											</div>
											<Skeleton height={6} className='rounded-full w-full' />
										</div>
										<div className='rounded-xl border border-white/10 bg-black/15 p-3 mb-3'>
											<Skeleton height={14} width={130} className='mb-2' />
											<div className='space-y-2'>
												<div className='flex items-center justify-between gap-2'>
													<div className='flex items-center gap-2'>
														<Skeleton circle height={40} width={40} />
														<Skeleton height={10} width={120} />
													</div>
													<Skeleton height={10} width={50} />
												</div>
											</div>
										</div>
										<div className='rounded-xl border border-white/10 bg-black/15 p-3'>
											<Skeleton height={16} width='42%' className='mb-3' />
											<div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3'>
												{Array.from({ length: 8 }).map((_, i) => (
													<div key={i} className='flex flex-col items-center text-center gap-1.5 p-2 rounded-lg'>
														<Skeleton circle height={36} width={36} />
														<Skeleton height={10} width='75%' />
														<Skeleton height={10} width='45%' />
													</div>
												))}
											</div>
										</div>
									</>} />
								) : badgePayload ? (
									<>
										<p className='text-white/75 text-sm mt-1'>
											Unlocked: <span className='text-dorkinians-yellow font-semibold'>{badgePayload.totalBadges}</span>
											{badgePayload.highestBadgeTier ? (
												<span>
													{" "}
													(highest tier: <span className='capitalize text-dorkinians-yellow'>{badgePayload.highestBadgeTier}</span>)
												</span>
											) : null}
										</p>
										<PlayerBadgeMilestoneGrid
											playerName={playerName ?? undefined}
											earned={badgePayload.earned}
											progress={badgePayload.progress}
											achieverCountsByBadgeKey={badgePayload.achieverCountsByBadgeKey}
											tierCountsByBadgeKey={badgePayload.tierCountsByBadgeKey}
											milestoneValuesByBadgeKey={badgePayload.milestoneValuesByBadgeKey}
											milestoneLeadersByBadgeKey={badgePayload.milestoneLeadersByBadgeKey}
										/>
									</>
								) : (
									<p className='text-white/65 text-sm mt-2'>No badge data available.</p>
								)}
							</div>
						) : null}

						{showPastWrappedFooter ? (
							<div className='pt-8 pb-12 text-center border-t border-white/10 mt-6 flex flex-col items-center gap-3'>
								{matchday ? (
									<>
										<h4 className='sub-title text-sm font-semibold text-white' data-testid='player-profile-see-past-seasons-wrapped'>
											Past seasons wrapped
										</h4>
										<SeasonShelf seasons={pastWrappedSeasons} name={displayName ?? ""} hrefFor={(s) => `/wrapped/${wrappedSlug}?season=${encodeURIComponent(s)}`} />
										<p className='max-w-sm text-xs leading-relaxed text-white/60'>Tap a season to pull it out, then open it.</p>
									</>
								) : (
									<>
								<button
									ref={pastSeasonsTriggerRef}
									type='button'
									data-testid='player-profile-see-past-seasons-wrapped'
									onClick={() => {
										setPastSeasonsOpen((o) => !o);
										if (!pastSeasonsOpen) {
											requestAnimationFrame(() => {
												const btn = pastSeasonsTriggerRef.current;
												if (btn) {
													const r = btn.getBoundingClientRect();
													setPastSeasonsMenuPos({ top: r.bottom + 8, left: r.left });
												}
											});
										}
									}}
									className='inline-flex items-center gap-2 mx-auto text-sm font-medium text-white underline decoration-white/50 underline-offset-2 hover:text-dorkinians-yellow hover:decoration-dorkinians-yellow bg-transparent border-0 cursor-pointer order-1'>
									<Image src='/icons/icon-96x96.png' alt='' width={20} height={20} className='rounded-full shrink-0' />
									See past seasons wrapped
								</button>
								<p className='text-white/60 text-xs max-w-sm leading-relaxed order-2'>
									Open the menu above to pick a season and view that Season Wrapped.
								</p>
								{pastSeasonsOpen && pastSeasonsMenuPos && typeof document !== "undefined"
									? createPortal(
											<div
												ref={pastSeasonsDropdownRef}
												data-testid='player-profile-past-seasons-menu'
												className='fixed z-[300] min-w-[13rem] max-h-[min(50vh,20rem)] overflow-y-auto rounded-xl border-2 border-[#E8C547]/70 bg-[#0f140c] py-2 shadow-[0_16px_48px_rgba(0,0,0,0.75)] ring-1 ring-[#E8C547]/40'
												style={{
													top: pastSeasonsMenuPos.top,
													left: pastSeasonsMenuPos.left,
												}}
												role='listbox'
												aria-label='Past seasons wrapped'>
												{pastWrappedSeasons.map((s) => (
													<Link
														key={s}
														href={`/wrapped/${wrappedSlug}?season=${encodeURIComponent(s)}`}
														role='option'
														prefetch={false}
														className='block w-full px-4 py-2.5 text-left text-sm text-white/95 hover:bg-white/12'
														onClick={() => setPastSeasonsOpen(false)}>
														{s}
													</Link>
												))}
											</div>,
											document.body,
										)
									: null}
									</>
								)}
							</div>
						) : null}
					</>
				)}
			</div>
		</div>
	);
}

function WrappedFriendliesCheckbox({
	checked,
	onChange,
	testId,
}: {
	checked: boolean;
	onChange: (next: boolean) => void;
	testId: string;
}) {
	return (
		<label className='mt-2 flex items-center justify-center gap-2 text-xs text-white/85 cursor-pointer select-none'>
			<input
				type='checkbox'
				data-testid={testId}
				checked={checked}
				onChange={(e) => onChange(e.target.checked)}
				className='h-4 w-4 cursor-pointer accent-[#E8C547]'
			/>
			Include friendlies in stats
		</label>
	);
}

const WRAPPED_BOX =
	"relative z-30 overflow-visible rounded-xl border-2 border-[#E8C547]/60 bg-gradient-to-br from-[#E8C547]/45 via-[#E8C547]/28 to-[#b8941f]/18 p-4 md:p-5 shadow-lg shadow-black/30 ring-1 ring-inset ring-[#E8C547]/35 isolate";
/** Quieter behind the gold ticket, so the ticket is what shines. */
const WRAPPED_BOX_TICKET = "relative z-30 overflow-visible rounded-xl border border-[#E8C547]/40 bg-[#12180e]/80 px-3 pb-4 pt-5 md:p-5 shadow-lg shadow-black/30 isolate [&_h3]:mt-4 [&_img]:hidden";

function HeadlineStat({ label, value, icon, stat }: { label: string; value: number | string; icon: string; stat?: string }) {
	const matchday = useMatchday();
	if (matchday) {
		return (
			<div className='flex items-center gap-2 rounded-lg bg-white/10 p-2 max-[359px]:gap-1.5 max-[359px]:p-1.5 md:gap-3 md:p-3'>
				<Image src={statIconSrc(icon, true, stat)} alt='' width={40} height={40} className='h-8 w-8 shrink-0 object-contain max-[359px]:h-6 max-[359px]:w-6 md:h-10 md:w-10' />
				<div className='min-w-0'>
					<p className='text-sm leading-5 text-white/70'>{label}</p>
					<p className='text-xl font-bold text-white max-[359px]:text-lg md:text-2xl'><RollingNumber value={typeof value === "number" ? value.toLocaleString() : value} /></p>
				</div>
			</div>
		);
	}
	return (
		<div className='rounded-md border border-white/10 bg-black/15 p-2'>
			<p className='text-[11px] uppercase tracking-wide text-white/60'>{label}</p>
			<p className='text-lg font-semibold text-white'><RollingNumber value={typeof value === "number" ? value.toLocaleString() : value} /></p>
		</div>
	);
}
