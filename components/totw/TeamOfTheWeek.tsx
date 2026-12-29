"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { WeeklyTOTW, MatchDetail } from "@/types";
import { formationCoordinateObject } from "@/lib/formations/formationCoordinates";
import PlayerDetailModal from "./PlayerDetailModal";
import Image from "next/image";
import { toBlob } from "html-to-image";
import { useNavigationStore } from "@/lib/stores/navigation";
import { getCurrentSeasonFromStorage } from "@/lib/services/currentSeasonService";
import { Listbox } from "@headlessui/react";
import { ChevronUpDownIcon, CheckIcon } from "@heroicons/react/20/solid";
import { ShareIcon } from "@heroicons/react/24/outline";
import Button from "@/components/ui/Button";
import Skeleton from "@/components/skeletons/Bone";
import { TOTWPitchSkeleton, TOTWPlayerDetailsSkeleton } from "@/components/skeletons";
import { TooltipSurface } from "@/components/ui/Tooltip";
import { appConfig } from "@/config-and-release/config";
import { log } from "@/lib/utils/logger";
import { cachedFetch, generatePageCacheKey } from "@/lib/utils/pageCache";
import { UmamiEvents } from "@/lib/analytics/events";
import { trackEvent } from "@/lib/utils/trackEvent";
import RollingNumber from "@/components/motion/RollingNumber";
import Reveal from "@/components/motion/Reveal";
import { ChalkLines, StarCover } from "@/components/motion/scenes/picks";
import { Burst, step } from "@/components/motion/scenes/shared";
import PointsFly from "@/components/motion/PointsFly";
import { flapEnd, FlapScore, PitchBall, settle, useWeekChange } from "@/components/motion/scenes/week";
import { useMatchday } from "@/lib/motion/preference";
import { dayAndMonth } from "@/lib/motion/shortDate";
import { paintSvgs } from "@/lib/motion/still";

/** Room round the shared picture, in pixels. */
const SHARE_EDGE = 16;

interface MatchDetailWithSummary extends MatchDetail {
	matchSummary?: string | null;
	opposition?: string | null;
}

interface Week {
	week: number;
	dateLookup: string;
	weekAdjusted: string;
	totwScore?: number;
}

interface TOTWPlayer {
	playerName: string;
	ftpScore: number;
	position: string;
}

const getWeekDateTimestamp = (week: Week): number | null => {
	if (!week.dateLookup) return null;

	// dateLookup format is expected like "Sat, 18 Apr 2026".
	const parsed = Date.parse(week.dateLookup);
	if (!Number.isNaN(parsed)) return parsed;

	// Fallback: strip weekday prefix if present and try again.
	const withoutWeekday = week.dateLookup.replace(/^[A-Za-z]{3},\s*/, "");
	const parsedFallback = Date.parse(withoutWeekday);
	return Number.isNaN(parsedFallback) ? null : parsedFallback;
};

const sortWeeksByDateLookup = (weeks: Week[]): Week[] => {
	return [...weeks].sort((a, b) => {
		const aTimestamp = getWeekDateTimestamp(a);
		const bTimestamp = getWeekDateTimestamp(b);

		if (aTimestamp !== null && bTimestamp !== null) {
			return aTimestamp - bTimestamp;
		}

		// Keep deterministic order when date parsing is unavailable.
		return Number(a.week) - Number(b.week);
	});
};

export default function TeamOfTheWeek() {
	const {
		cacheTOTWSeasons,
		cacheTOTWWeeks,
		cacheTOTWWeekData,
		getCachedTOTWSeasons,
		getCachedTOTWWeeks,
		getCachedTOTWWeekData,
		getCachedPageData,
		setCachedPageData,
	} = useNavigationStore();

	const [seasons, setSeasons] = useState<string[]>([]);
	const [currentSeason, setCurrentSeason] = useState<string | null>(null);
	const [selectedSeason, setSelectedSeason] = useState<string>("");
	const [weeks, setWeeks] = useState<Week[]>([]);
	const [currentWeek, setCurrentWeek] = useState<number | null>(null);
	const [selectedWeek, setSelectedWeek] = useState<number>(0);
	const [totwData, setTotwData] = useState<WeeklyTOTW | null>(null);
	const [players, setPlayers] = useState<TOTWPlayer[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
	const [playerDetails, setPlayerDetails] = useState<MatchDetailWithSummary[] | null>(null);
	const [aggregatedPlayerStats, setAggregatedPlayerStats] = useState<any>(null);
	const [totwAppearances, setTotwAppearances] = useState<number | undefined>(undefined);
	const [showModal, setShowModal] = useState(false);
	const [showInfoTooltip, setShowInfoTooltip] = useState(false);
	const [loadingPlayerDetails, setLoadingPlayerDetails] = useState(false);
	const [isSharingTOTW, setIsSharingTOTW] = useState(false);
	const [containerWidth, setContainerWidth] = useState(800);
	const [isDesktopViewport, setIsDesktopViewport] = useState(false);
	const [isAllTimeSelected, setIsAllTimeSelected] = useState(false);
	const [isSeasonTOTWSelected, setIsSeasonTOTWSelected] = useState(false);

	// Fetch seasons on mount - check cache first, then parallelize with current week data if available
	useEffect(() => {
		if (appConfig.forceSkeletonView) {
			setLoading(true);
			return;
		}

		const cachedSeasons = getCachedTOTWSeasons();
		if (cachedSeasons) {
			setSeasons(cachedSeasons.seasons);
			if (cachedSeasons.currentSeason) {
				setCurrentSeason(cachedSeasons.currentSeason);
				setSelectedSeason(cachedSeasons.currentSeason);
				
				// If we have cached season, try to fetch weeks and current week data in parallel
				const cachedWeeks = getCachedTOTWWeeks(cachedSeasons.currentSeason);
				if (cachedWeeks && cachedWeeks.currentWeek !== null && cachedSeasons.currentSeason) {
					// Paint any cached XI, then always refetch so an open tab picks up post-seed changes.
					const cachedWeekData = getCachedTOTWWeekData(cachedSeasons.currentSeason, cachedWeeks.currentWeek);
					if (cachedWeekData) {
						setTotwData(cachedWeekData.totwData);
						setPlayers(cachedWeekData.players);
						setLoading(false);
					}
					const cacheKey = generatePageCacheKey("totw", "team-of-the-week", "week-data", { 
						season: cachedSeasons.currentSeason, 
						week: cachedWeeks.currentWeek 
					});
					cachedFetch(`/api/totw/week-data?season=${encodeURIComponent(cachedSeasons.currentSeason)}&week=${cachedWeeks.currentWeek}`, {
						method: "GET",
						cacheKey,
						getCachedPageData,
						setCachedPageData,
					})
						.then(data => {
							if (data?.totwData && cachedSeasons.currentSeason && cachedWeeks.currentWeek !== null) {
								cacheTOTWWeekData(cachedSeasons.currentSeason, cachedWeeks.currentWeek, data.totwData, data.players || []);
								setTotwData(data.totwData);
								setPlayers(data.players || []);
							}
						})
						.catch(() => {});
				}
			} else if (cachedSeasons.seasons.length > 0) {
				setSelectedSeason(cachedSeasons.seasons[0]);
			}
			// Continue to network bootstrap below so seasons/latestGameweek refresh after a seed.
		}

		const fetchSeasonsAndCurrentWeek = async () => {
			try {
				// One round-trip: seasons + weeks + current week-data (avoids seasons→weeks→week-data waterfall)
				const bootstrapCacheKey = generatePageCacheKey("totw", "team-of-the-week", "current-week", {});
				const bootstrap = await cachedFetch("/api/totw/current-week", {
					method: "GET",
					cacheKey: bootstrapCacheKey,
					getCachedPageData,
					setCachedPageData,
				});

				if (!bootstrap?.seasons) {
					return;
				}

				setSeasons(bootstrap.seasons);
				const seasonToUse =
					bootstrap.currentSeason ||
					getCurrentSeasonFromStorage() ||
					bootstrap.seasons.find((s: string) => s !== "All Time") ||
					bootstrap.seasons[0] ||
					null;

				cacheTOTWSeasons(bootstrap.seasons, bootstrap.currentSeason || getCurrentSeasonFromStorage() || null);

				if (seasonToUse && seasonToUse !== "All Time") {
					setCurrentSeason(seasonToUse);
					setSelectedSeason(seasonToUse);

					if (Array.isArray(bootstrap.weeks) && bootstrap.weeks.length > 0) {
						const sortedWeeks = sortWeeksByDateLookup(bootstrap.weeks as Week[]);
						const regularWeeks = sortedWeeks.filter((w) => w.week !== 0);
						const weekToSelect =
							bootstrap.currentWeek && bootstrap.currentWeek !== 0
								? Number(bootstrap.currentWeek)
								: regularWeeks.length > 0
									? regularWeeks[regularWeeks.length - 1].week
									: null;
						if (weekToSelect != null) {
							cacheTOTWWeeks(seasonToUse, sortedWeeks, weekToSelect, bootstrap.latestGameweek);
							setWeeks(sortedWeeks);
							setCurrentWeek(weekToSelect);
							setSelectedWeek(weekToSelect);
							if (bootstrap.weekData) {
								cacheTOTWWeekData(seasonToUse, weekToSelect, bootstrap.weekData, bootstrap.players || []);
							}
						}
					}
				} else if (bootstrap.seasons.length > 0) {
					setSelectedSeason(seasonToUse || bootstrap.seasons[0]);
				}
			} catch (error) {
				console.error("Error fetching TOTW current week bootstrap:", error);
			}
		};
		fetchSeasonsAndCurrentWeek();
	}, [getCachedTOTWSeasons, cacheTOTWSeasons, getCachedTOTWWeeks, cacheTOTWWeeks, getCachedTOTWWeekData, cacheTOTWWeekData, getCachedPageData, setCachedPageData]);

	// Handle season selection change
	useEffect(() => {
		if (!selectedSeason) return;
		
		// Check if "All Time" is selected
		const isAllTime = selectedSeason === "All Time";
		setIsAllTimeSelected(isAllTime);
		
		// If "All Time" is selected, reset week selection and clear weeks
		if (isAllTime) {
			setWeeks([]);
			setSelectedWeek(0);
			setCurrentWeek(null);
			setIsSeasonTOTWSelected(false);
			return;
		}
		
		// Reset season TOTW selection when season changes (unless it's "All Time")
		setIsSeasonTOTWSelected(false);
	}, [selectedSeason]);

	// Fetch weeks when season changes - check cache first
	useEffect(() => {
		if (!selectedSeason || selectedSeason === "All Time") return;
		if (appConfig.forceSkeletonView) {
			setLoading(true);
			return;
		}

		const cachedWeeks = getCachedTOTWWeeks(selectedSeason);
		if (cachedWeeks) {
			const sortedWeeks = sortWeeksByDateLookup(cachedWeeks.weeks);
			setWeeks(sortedWeeks);
			if (cachedWeeks.currentWeek !== null && cachedWeeks.currentWeek !== 0) {
				setCurrentWeek(cachedWeeks.currentWeek);
				setSelectedWeek(cachedWeeks.currentWeek);
			} else if (sortedWeeks.length > 0) {
				// Skip week 0 (Team of the Season) for default selection
				const regularWeeks = sortedWeeks.filter((w) => w.week !== 0);
				if (regularWeeks.length > 0) {
					const weekToSelect = regularWeeks[regularWeeks.length - 1].week;
					setCurrentWeek(weekToSelect);
					setSelectedWeek(weekToSelect);
				}
			}
			return;
		}

		const fetchWeeks = async () => {
			try {
				const cacheKey = generatePageCacheKey("totw", "team-of-the-week", "weeks", { season: selectedSeason });
				const data = await cachedFetch(`/api/totw/weeks?season=${encodeURIComponent(selectedSeason)}`, {
					method: "GET",
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				
				if (data.error) {
					log("error", "API Error:", data.error);
					setWeeks([]);
					return;
				}
				
				if (data.weeks && Array.isArray(data.weeks)) {
					const sortedWeeks = sortWeeksByDateLookup(data.weeks);
					setWeeks(sortedWeeks);
					// Prioritize latestGameweek from SiteDetail, then currentWeek, then last week in list
					// Skip week 0 (Team of the Season) for default selection
					let weekToSelect: number | null = null;
					if (data.latestGameweek && data.latestGameweek !== "") {
						const latestWeekNum = Number(data.latestGameweek);
						if (!isNaN(latestWeekNum) && latestWeekNum !== 0) {
							weekToSelect = latestWeekNum;
							log("info", "Setting week to latestGameweek from SiteDetail:", weekToSelect);
						}
					}
					if (weekToSelect === null && data.currentWeek !== null && data.currentWeek !== undefined && data.currentWeek !== 0) {
						weekToSelect = data.currentWeek;
						log("info", "Setting week to currentWeek from API:", weekToSelect);
					}
					if (weekToSelect === null && sortedWeeks.length > 0) {
						// Skip week 0 (Team of the Season) for default selection
						const regularWeeks = sortedWeeks.filter((w: Week) => w.week !== 0);
						if (regularWeeks.length > 0) {
							weekToSelect = regularWeeks[regularWeeks.length - 1].week;
							log("info", "Setting week to last week in list:", weekToSelect);
						}
					}
					if (weekToSelect !== null) {
						setCurrentWeek(weekToSelect);
						setSelectedWeek(weekToSelect);
					} else {
						log("info", "No weeks found for season:", selectedSeason);
						setWeeks([]);
					}
					cacheTOTWWeeks(selectedSeason, sortedWeeks, weekToSelect, data.latestGameweek);
				} else {
					log("error", "Invalid weeks data format:", data);
					setWeeks([]);
				}
			} catch (error) {
				log("error", "Error fetching weeks:", error);
				setWeeks([]);
			}
		};
		fetchWeeks();
	}, [selectedSeason, getCachedTOTWWeeks, cacheTOTWWeeks]);

	// Handle week selection change
	useEffect(() => {
		if (selectedWeek === 0 && selectedSeason && selectedSeason !== "All Time") {
			setIsSeasonTOTWSelected(true);
		} else {
			setIsSeasonTOTWSelected(false);
		}
	}, [selectedWeek, selectedSeason]);

	// Fetch TOTW data when season/week changes - check cache first
	useEffect(() => {
		if (!selectedSeason) return;
		
		// Handle "All Time" selection
		if (isAllTimeSelected) {
			if (appConfig.forceSkeletonView) {
				setLoading(true);
				return;
			}

			const fetchSeasonData = async () => {
				setLoading(true);
				try {
					const cacheKey = generatePageCacheKey("totw", "team-of-the-week", "season-data", { season: selectedSeason });
					const data = await cachedFetch(
						`/api/totw/season-data?season=${encodeURIComponent(selectedSeason)}`,
						{
							method: "GET",
							cacheKey,
							getCachedPageData,
							setCachedPageData,
						}
					);
					
					if (data.totwData) {
						setTotwData(data.totwData);
						setPlayers(data.players || []);
						
						// Log player matching for debugging
						if (data.players && data.players.length > 0) {
							log("info", `[TOTW] Player FTP scores:`, data.players.map((p: any) => `${p.playerName}: ${p.ftpScore}`));
						}
					} else {
						log("info", `[TOTW] No SeasonTOTW data found for ${selectedSeason}`);
						setTotwData(null);
						setPlayers([]);
					}
				} catch (error) {
					log("error", "[TOTW] Error fetching season data:", error);
					setTotwData(null);
					setPlayers([]);
				} finally {
					setLoading(false);
				}
			};
			fetchSeasonData();
			return;
		}

		// Handle "Team of the Season" selection
		// Only fetch if weeks have been loaded (to prevent fetching during initial load when selectedWeek is 0)
		if (isSeasonTOTWSelected && selectedWeek === 0 && weeks.length > 0) {
			if (appConfig.forceSkeletonView) {
				setLoading(true);
				return;
			}

			const fetchSeasonData = async () => {
				setLoading(true);
				try {
					const cacheKey = generatePageCacheKey("totw", "team-of-the-week", "season-data", { season: selectedSeason });
					const data = await cachedFetch(
						`/api/totw/season-data?season=${encodeURIComponent(selectedSeason)}`,
						{
							method: "GET",
							cacheKey,
							getCachedPageData,
							setCachedPageData,
						}
					);
					
					if (data.totwData) {
						setTotwData(data.totwData);
						setPlayers(data.players || []);
						
						// Log player matching for debugging
						if (data.players && data.players.length > 0) {
							log("info", `[TOTW] Player FTP scores:`, data.players.map((p: any) => `${p.playerName}: ${p.ftpScore}`));
						}
					} else {
						log("info", `[TOTW] No SeasonTOTW data found for ${selectedSeason}`);
						setTotwData(null);
						setPlayers([]);
					}
				} catch (error) {
					log("error", "[TOTW] Error fetching season data:", error);
					setTotwData(null);
					setPlayers([]);
				} finally {
					setLoading(false);
				}
			};
			fetchSeasonData();
			return;
		}

		// Handle normal week selection
		if (!selectedWeek || selectedWeek === 0) return;
		if (appConfig.forceSkeletonView) {
			setLoading(true);
			return;
		}

		const cachedWeekData = getCachedTOTWWeekData(selectedSeason, selectedWeek);
		if (cachedWeekData) {
			setTotwData(cachedWeekData.totwData);
			setPlayers(cachedWeekData.players);
			setLoading(false);
		}

		const fetchWeekData = async () => {
			if (!cachedWeekData) {
				setLoading(true);
			}
			try {
				const cacheKey = generatePageCacheKey("totw", "team-of-the-week", "week-data", { 
					season: selectedSeason, 
					week: selectedWeek 
				});
				// Bypass page-cache hit so an open tab refreshes after seeding.
				const response = await fetch(
					`/api/totw/week-data?season=${encodeURIComponent(selectedSeason)}&week=${selectedWeek}`,
					{ method: "GET", cache: "no-store" },
				);
				if (!response.ok) {
					throw new Error(`HTTP error! status: ${response.status}`);
				}
				const data = await response.json();
				setCachedPageData(cacheKey, data);
				
				if (data.totwData) {
					setTotwData(data.totwData);
					setPlayers(data.players || []);
					cacheTOTWWeekData(selectedSeason, selectedWeek, data.totwData, data.players || []);
					
					// Log player matching for debugging
					if (data.players && data.players.length > 0) {
						log("info", `[TOTW] Player FTP scores:`, data.players.map((p: any) => `${p.playerName}: ${p.ftpScore}`));
					}
				} else {
					log("info", `[TOTW] No TOTW data found for week ${selectedWeek}`);
					setTotwData(null);
					setPlayers([]);
				}
			} catch (error) {
				log("error", "[TOTW] Error fetching week data:", error);
				if (!cachedWeekData) {
					setTotwData(null);
					setPlayers([]);
				}
			} finally {
				setLoading(false);
			}
		};
		fetchWeekData();
	}, [selectedSeason, selectedWeek, isAllTimeSelected, isSeasonTOTWSelected, weeks, getCachedTOTWWeekData, cacheTOTWWeekData, setCachedPageData]);

	// Update container width on resize and when data loads
	useEffect(() => {
		const updateWidth = () => {
			if (pitchContainerRef.current) {
				setContainerWidth(pitchContainerRef.current.offsetWidth);
			}
		};

		// Initial update
		updateWidth();
		
		// Update on window resize
		window.addEventListener('resize', updateWidth);
		
		// Update when data loads (container might not be sized initially)
		const timeoutId = setTimeout(updateWidth, 100);
		
		return () => {
			window.removeEventListener('resize', updateWidth);
			clearTimeout(timeoutId);
		};
	}, [totwData, loading]);

	// Desktop (md+) name boxes need extra gap so four-across rows do not form a solid bar
	useEffect(() => {
		if (typeof window === "undefined") return;
		const mq = window.matchMedia("(min-width: 768px)");
		const apply = (): void => setIsDesktopViewport(mq.matches);
		apply();
		mq.addEventListener("change", apply);
		return () => mq.removeEventListener("change", apply);
	}, []);

	// Handle player click
	const handlePlayerClick = async (playerName: string) => {
		if (!selectedSeason || !playerName) return;

		setLoadingPlayerDetails(true);
		setSelectedPlayer(playerName);

		try {
			// Use season-player-details API for "All Time" or "Team of the Season"
			if (isAllTimeSelected || isSeasonTOTWSelected) {
				const queryUrl = `/api/totw/season-player-details?season=${encodeURIComponent(selectedSeason)}&playerName=${encodeURIComponent(playerName)}`;
				log("info", "[TOTW] Season player details query:", queryUrl);

				const cacheKey = generatePageCacheKey("totw", "team-of-the-week", "season-player-details", { 
					season: selectedSeason, 
					playerName 
				});
				const data = await cachedFetch(queryUrl, {
					method: "GET",
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				if (data.aggregatedStats) {
					setAggregatedPlayerStats(data);
					setPlayerDetails(null);
					setTotwAppearances(data.totwAppearances);
					trackEvent(UmamiEvents.TotwPlayerOpened, {
						playerName,
						totwSubPage: "totw",
					});
					setShowModal(true);
				}
			} else {
				// Use regular player-details API for weekly TOTW
				if (!selectedWeek) return;
				
				const queryUrl = `/api/totw/player-details?season=${encodeURIComponent(selectedSeason)}&week=${selectedWeek}&playerName=${encodeURIComponent(playerName)}`;
				log("info", "[TOTW] Player details query:", queryUrl);

				const cacheKey = generatePageCacheKey("totw", "team-of-the-week", "player-details", { 
					season: selectedSeason, 
					week: selectedWeek, 
					playerName 
				});
				const data = await cachedFetch(queryUrl, {
					method: "GET",
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				if (data.matchDetails) {
					setPlayerDetails(data.matchDetails);
					setAggregatedPlayerStats(null);
					setTotwAppearances(data.totwAppearances);
					trackEvent(UmamiEvents.TotwPlayerOpened, {
						playerName,
						week: selectedWeek,
						totwSubPage: "totw",
					});
					setShowModal(true);
				}
			}
		} catch (error) {
			console.error("Error fetching player details:", error);
			setSelectedPlayer(null);
		} finally {
			setLoadingPlayerDetails(false);
		}
	};

	// Map player positions to formation positions
	const getPlayerPosition = (formation: string, positionKey: string): { x: number; y: number } | null => {
		if (!formation || !formationCoordinateObject[formation]) return null;

		const formationData = formationCoordinateObject[formation];
		
		// Create mapping based on formation structure
		// Each formation has different number of defenders, midfielders, forwards
		// The position keys (gk1, def1-5, mid1-5, fwd1-3) map to Pos1-11 based on formation
		const getPosKey = (key: string): keyof typeof formationData | null => {
			// Goalkeeper is always Pos1
			if (key === "gk1") return "Pos1";
			
			// Map based on formation
			if (formation === "3-4-3") {
				if (key === "def1") return "Pos2";
				if (key === "def2") return "Pos3";
				if (key === "def3") return "Pos4";
				if (key === "mid1") return "Pos5";
				if (key === "mid2") return "Pos6";
				if (key === "mid3") return "Pos7";
				if (key === "mid4") return "Pos8";
				if (key === "fwd1") return "Pos9";
				if (key === "fwd2") return "Pos10";
				if (key === "fwd3") return "Pos11";
			} else if (formation === "4-4-2") {
				if (key === "def1") return "Pos2";
				if (key === "def2") return "Pos3";
				if (key === "def3") return "Pos4";
				if (key === "def4") return "Pos5";
				if (key === "mid1") return "Pos6";
				if (key === "mid2") return "Pos7";
				if (key === "mid3") return "Pos8";
				if (key === "mid4") return "Pos9";
				if (key === "fwd1") return "Pos10";
				if (key === "fwd2") return "Pos11";
			} else if (formation === "4-3-3") {
				if (key === "def1") return "Pos2";
				if (key === "def2") return "Pos3";
				if (key === "def3") return "Pos4";
				if (key === "def4") return "Pos5";
				if (key === "mid1") return "Pos6";
				if (key === "mid2") return "Pos7";
				if (key === "mid3") return "Pos8";
				if (key === "fwd1") return "Pos9";
				if (key === "fwd2") return "Pos10";
				if (key === "fwd3") return "Pos11";
			} else if (formation === "3-5-2") {
				if (key === "def1") return "Pos2";
				if (key === "def2") return "Pos3";
				if (key === "def3") return "Pos4";
				if (key === "mid1") return "Pos5";
				if (key === "mid2") return "Pos6";
				if (key === "mid3") return "Pos7";
				if (key === "mid4") return "Pos8";
				if (key === "mid5") return "Pos9";
				if (key === "fwd1") return "Pos10";
				if (key === "fwd2") return "Pos11";
			} else if (formation === "4-5-1") {
				if (key === "def1") return "Pos2";
				if (key === "def2") return "Pos3";
				if (key === "def3") return "Pos4";
				if (key === "def4") return "Pos5";
				if (key === "mid1") return "Pos6";
				if (key === "mid2") return "Pos7";
				if (key === "mid3") return "Pos8";
				if (key === "mid4") return "Pos9";
				if (key === "mid5") return "Pos10";
				if (key === "fwd1") return "Pos11";
			} else if (formation === "5-3-2") {
				if (key === "def1") return "Pos2";
				if (key === "def2") return "Pos3";
				if (key === "def3") return "Pos4";
				if (key === "def4") return "Pos5";
				if (key === "def5") return "Pos6";
				if (key === "mid1") return "Pos7";
				if (key === "mid2") return "Pos8";
				if (key === "mid3") return "Pos9";
				if (key === "fwd1") return "Pos10";
				if (key === "fwd2") return "Pos11";
			} else if (formation === "5-4-1") {
				if (key === "def1") return "Pos2";
				if (key === "def2") return "Pos3";
				if (key === "def3") return "Pos4";
				if (key === "def4") return "Pos5";
				if (key === "def5") return "Pos6";
				if (key === "mid1") return "Pos7";
				if (key === "mid2") return "Pos8";
				if (key === "mid3") return "Pos9";
				if (key === "mid4") return "Pos10";
				if (key === "fwd1") return "Pos11";
			}
			
			return null;
		};

		const posKey = getPosKey(positionKey);
		if (!posKey || !formationData[posKey]) return null;

		// Apply centering offsets to better center the formation on the pitch
		// Fine-tuned offsets to align formation with background image center
		// Shift right by ~10% and down by ~15% to center the formation horizontally and align with background image
		// Compress vertical spacing by 10% (reduce gaps by 10%)
		const baseY = formationData[posKey].y;
		const compressedY = 1 + (baseY - 1) * 0.97;
		return {
			x: formationData[posKey].x + 10,
			y: compressedY + 15,
		};
	};

	// Get player FTP score
	const getPlayerFTP = (playerName: string): number => {
		const player = players.find((p) => {
			// Try exact match first
			if (p.playerName === playerName) return true;
			// Try case-insensitive match
			if (p.playerName.toLowerCase().trim() === playerName.toLowerCase().trim()) return true;
			return false;
		});
		
		const ftp = player?.ftpScore || 0;
		if (ftp === 0 && playerName) {
			log("info", `[TOTW] No FTP score found for player: ${playerName}. Available players:`, players.map(p => p.playerName));
		}
		return ftp;
	};

	// Format player name (first initial + full surname)
	const formatPlayerName = (name: string): string => {
		const spacePosition = name.indexOf(" ");
		if (spacePosition > 0) {
			const firstInitial = name.substring(0, 1);
			const surname = name.substring(spacePosition + 1);
			return firstInitial + " " + surname;
		}
		return name;
	};

	// Get all players in formation order
	const getPlayersInFormation = (): Array<{ name: string; position: string; ftp: number; posKey: string }> => {
		if (!totwData) return [];

		const playersList: Array<{ name: string; position: string; ftp: number; posKey: string }> = [];

		// Always add goalkeeper first
		if (totwData.gk1) {
			playersList.push({
				name: totwData.gk1,
				position: "GK",
				ftp: getPlayerFTP(totwData.gk1),
				posKey: "gk1",
			});
		}

		// Add defenders
		["def1", "def2", "def3", "def4", "def5"].forEach((key) => {
			const playerName = totwData[key as keyof WeeklyTOTW] as string;
			if (playerName) {
				playersList.push({
					name: playerName,
					position: "DEF",
					ftp: getPlayerFTP(playerName),
					posKey: key,
				});
			}
		});

		// Add midfielders
		["mid1", "mid2", "mid3", "mid4", "mid5"].forEach((key) => {
			const playerName = totwData[key as keyof WeeklyTOTW] as string;
			if (playerName) {
				playersList.push({
					name: playerName,
					position: "MID",
					ftp: getPlayerFTP(playerName),
					posKey: key,
				});
			}
		});

		// Add forwards
		["fwd1", "fwd2", "fwd3"].forEach((key) => {
			const playerName = totwData[key as keyof WeeklyTOTW] as string;
			if (playerName) {
				playersList.push({
					name: playerName,
					position: "FWD",
					ftp: getPlayerFTP(playerName),
					posKey: key,
				});
			}
		});

		return playersList;
	};

	const playersInFormation = getPlayersInFormation();
	const formation = totwData?.bestFormation || "";
	const pitchContainerRef = useRef<HTMLDivElement>(null);
	const matchday = useMatchday();
	const teamOnPitch = loading || !totwData ? "" : `${selectedSeason}:${selectedWeek}:${playersInFormation.map((p) => p.name).join("|")}`;
	useWeekChange(pitchContainerRef, teamOnPitch);
	const shareCaptureRef = useRef<HTMLDivElement>(null);
	const totalRef = useRef<HTMLSpanElement>(null);
	const previousTenWeeks = useMemo(() => {
		if (!weeks || weeks.length === 0 || selectedWeek <= 0) return [] as Week[];
		return weeks
			.filter((w) => w.week > 0 && w.week < selectedWeek)
			.sort((a, b) => b.week - a.week)
			.slice(0, 10);
	}, [weeks, selectedWeek]);

	const bestPreviousWeek = previousTenWeeks.reduce<Week | null>((best, w) => (Number(w.totwScore || 0) > Number(best?.totwScore || 0) ? w : best), null);

	const showPreviousWeeksStrip =
		!isAllTimeSelected && !isSeasonTOTWSelected && selectedWeek > 0 && previousTenWeeks.length > 0;

	const handleShareTOTW = async () => {
		if (!shareCaptureRef.current || !totwData || isSharingTOTW) return;
		setIsSharingTOTW(true);
		const card = shareCaptureRef.current;
		try {
			await settle(card);
			const unpaint = paintSvgs(card);
			const size = { width: card.offsetWidth + SHARE_EDGE * 2, height: card.offsetHeight + SHARE_EDGE * 2 };
			const blob = await toBlob(card, {
				...size,
				pixelRatio: 2,
				backgroundColor: "#0f0f0f",
				style: { boxSizing: "border-box", padding: `${SHARE_EDGE}px` },
			}).finally(unpaint);
			if (!blob) return;

			const modeLabel = isAllTimeSelected ? "all-time" : isSeasonTOTWSelected ? "season" : `week-${selectedWeek}`;
			const seasonLabel = (selectedSeason || "season").replace(/[^\w\-]+/g, "-");
			const file = new File([blob], `dorkinians-totw-${seasonLabel}-${modeLabel}.png`, { type: "image/png" });

			if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
				await navigator.share({
					files: [file],
					title: "Dorkinians Team of the Week",
					text: "Check out this Dorkinians Team of the Week.",
				});
				return;
			}

			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = file.name;
			a.click();
			URL.revokeObjectURL(url);
		} catch (error) {
			console.warn("TOTW share failed", error);
		} finally {
			setIsSharingTOTW(false);
		}
	};

	// Track row player counts and positions for 4-player row adjustments
	const rowPlayerData = useMemo(() => {
		if (!formation || playersInFormation.length === 0) return new Map<number, { playerCount: number; players: Array<{ player: typeof playersInFormation[0]; position: { x: number; y: number }; index: number }> }>();
		
		const rowData = new Map<number, { playerCount: number; players: Array<{ player: typeof playersInFormation[0]; position: { x: number; y: number }; index: number }> }>();
		
		playersInFormation.forEach((player, index) => {
			const position = getPlayerPosition(formation, player.posKey);
			if (position) {
				const rowY = Math.round(position.y);
				const existing = rowData.get(rowY);
				if (existing) {
					existing.playerCount++;
					existing.players.push({ player, position, index });
				} else {
					rowData.set(rowY, {
						playerCount: 1,
						players: [{ player, position, index }],
					});
				}
			}
		});
		
		// Sort players in each row by x position
		rowData.forEach((data) => {
			data.players.sort((a, b) => a.position.x - b.position.x);
		});
		
		return rowData;
	}, [formation, playersInFormation]);

	// Calculate dynamic box dimensions for each row based on player positions and container width
	const rowDimensions = useMemo(() => {
		if (!formation || playersInFormation.length === 0) return new Map<number, { width: number; height: number }>();

		// Use container width state (updates on resize)
		const width = containerWidth;
		const edgeMargin = 2; // Reduced gap in pixels from pitch edge
		const baseHeight = 44; // Consistent height for all boxes in a row

		// Group players by their y-coordinate and track x positions
		const rowData = new Map<number, { playerCount: number; minX: number; maxX: number }>();
		
		playersInFormation.forEach((player) => {
			const position = getPlayerPosition(formation, player.posKey);
			if (position) {
				const rowY = Math.round(position.y);
				const existing = rowData.get(rowY);
				if (existing) {
					existing.playerCount++;
					existing.minX = Math.min(existing.minX, position.x);
					existing.maxX = Math.max(existing.maxX, position.x);
				} else {
					rowData.set(rowY, {
						playerCount: 1,
						minX: position.x,
						maxX: position.x,
					});
				}
			}
		});

		// Calculate dimensions for each row
		const dimensions = new Map<number, { width: number; height: number }>();
		const minWidth = 55; // Minimum width in pixels

		rowData.forEach((data, rowY) => {
			// Four-across rows used a 1px gap that reads as a solid bar on desktop; keep a visible pitch gap there
			const gapBetweenBoxes = data.playerCount === 4 ? (isDesktopViewport ? 8 : 1) : 2;
			
			// Get players in this row with their positions
			const rowPlayersWithPositions = playersInFormation
				.map((player) => {
					const position = getPlayerPosition(formation, player.posKey);
					return position && Math.round(position.y) === rowY 
						? { player, position } 
						: null;
				})
				.filter((item): item is { player: typeof playersInFormation[0]; position: { x: number; y: number } } => item !== null)
				.sort((a, b) => a.position.x - b.position.x);
			
			// For rows with 1-3 players, size boxes to fit names (not maximize)
			if (data.playerCount <= 3) {
				// Estimate width needed for names (rough calculation: ~8px per character + padding)
				const padding = 16; // px-2 on both sides = 8px * 2
				const maxNameLength = Math.max(...rowPlayersWithPositions.map(({ player }) => formatPlayerName(player.name).length));
				const estimatedNameWidth = (maxNameLength * 8) + padding; // ~8px per character
				
				// Calculate minimum spacing between adjacent players to ensure gaps
				let minSpacing = Infinity;
				if (rowPlayersWithPositions.length > 1) {
					for (let i = 0; i < rowPlayersWithPositions.length - 1; i++) {
						const spacing = (rowPlayersWithPositions[i + 1].position.x - rowPlayersWithPositions[i].position.x) / 100 * width;
						minSpacing = Math.min(minSpacing, spacing);
					}
				}
				
				// Box width should be less than minimum spacing to ensure gaps (if multiple players)
				let boxWidth = Math.max(minWidth, estimatedNameWidth);
				if (rowPlayersWithPositions.length > 1 && minSpacing < Infinity) {
					// Ensure box width leaves at least gapBetweenBoxes space between boxes
					const maxBoxWidth = minSpacing - gapBetweenBoxes;
					boxWidth = Math.min(boxWidth, maxBoxWidth);
				}
				
				if (isDesktopViewport) {
					boxWidth = Math.max(minWidth, boxWidth - 8);
				}

				dimensions.set(rowY, {
					width: boxWidth,
					height: baseHeight,
				});
			} else {
				// For rows with 4+ players, calculate based on spacing between players
				// Apply position adjustments for 4-player rows to bring players closer
				const adjustedPositions = rowPlayersWithPositions.map((item, idx) => {
					if (data.playerCount === 4) {
						// Apply same adjustments as in rendering: reduce spread
						if (idx === 0) {
							// Leftmost: move wider (left) - reduced spread
							return { ...item, position: { ...item.position, x: item.position.x - 2.5 } };
						} else if (idx === 1) {
							// Left inner: move narrower (right) - move closer to center
							return { ...item, position: { ...item.position, x: item.position.x + 2.5 } };
						} else if (idx === 2) {
							// Right inner: move narrower (left) - move closer to center
							return { ...item, position: { ...item.position, x: item.position.x - 2.5 } };
						} else if (idx === 3) {
							// Rightmost: move wider (right) - reduced spread
							return { ...item, position: { ...item.position, x: item.position.x + 2.5 } };
						}
					}
					return item;
				});
				
				// Find minimum spacing between adjacent players using adjusted positions
				let minSpacing = Infinity;
				for (let i = 0; i < adjustedPositions.length - 1; i++) {
					const spacing = (adjustedPositions[i + 1].position.x - adjustedPositions[i].position.x) / 100 * width;
					minSpacing = Math.min(minSpacing, spacing);
				}
				
				// Box width should maximize available space while maintaining gaps
				// Calculate from leftmost to rightmost adjusted positions
				const leftmostX = adjustedPositions[0].position.x;
				const rightmostX = adjustedPositions[adjustedPositions.length - 1].position.x;
				const totalRowWidth = ((rightmostX - leftmostX) / 100) * width;
				const totalGapWidth = gapBetweenBoxes * (data.playerCount - 1);
				const maxBoxWidthFromRow = (totalRowWidth - totalGapWidth) / data.playerCount;
				
				// Also consider spacing between adjacent players
				const maxBoxWidthFromSpacing = minSpacing - gapBetweenBoxes;
				
				// For 4-player rows, maximize width by using the full row width more aggressively
				// For other rows, use the smaller to maintain gaps
				let boxWidth;
				if (data.playerCount === 4) {
					// For 4-player rows, use the full available width from the row
					// Desktop: slightly narrower so adjacent boxes leave visible pitch between them
					const widerBoxWidth = maxBoxWidthFromRow * (isDesktopViewport ? 0.86 : 0.92);
					const widerFromSpacing = maxBoxWidthFromSpacing * (isDesktopViewport ? 1 : 1.05);
					const widthTrim = isDesktopViewport ? 10 : 5;
					boxWidth = Math.max(minWidth, Math.max(widerBoxWidth, widerFromSpacing) - widthTrim);
				} else if (data.playerCount === 5) {
					// For 5-player rows, use the smaller of the two and add 14px
					boxWidth = Math.max(minWidth, Math.min(maxBoxWidthFromRow, maxBoxWidthFromSpacing) + 14);
				} else {
					// Use the smaller of the two for other row sizes
					boxWidth = Math.max(minWidth, Math.min(maxBoxWidthFromRow, maxBoxWidthFromSpacing));
				}

				if (isDesktopViewport && data.playerCount !== 4) {
					boxWidth = Math.max(minWidth, boxWidth - 8);
				}

				dimensions.set(rowY, {
					width: boxWidth,
					height: baseHeight,
				});
			}
		});

		return dimensions;
	}, [formation, playersInFormation, containerWidth, isDesktopViewport]);

	return (
		<div className='flex flex-col px-[11.2px] md:px-[16.8px] pt-2 md:pt-4 pb-4 md:pb-6 relative md:max-w-2xl md:mx-auto lg:max-w-6xl min-[1920px]:max-w-7xl w-full'>
			{/* Header */}
			<div className='text-center mb-3 flex items-center justify-center gap-2'>
				<h1 
					className='page-title text-xl md:text-2xl font-bold text-dorkinians-yellow'
				>
					{loading ? "Team of the Week" : isAllTimeSelected ? "Team of All Time" : isSeasonTOTWSelected ? "Team of the Season" : "Team of the Week"}
				</h1>
				<button
					className='relative min-w-[40px] min-h-[40px] flex items-center justify-center'
					onMouseEnter={() => setShowInfoTooltip(true)}
					onMouseLeave={() => setShowInfoTooltip(false)}
					onTouchStart={() => setShowInfoTooltip(!showInfoTooltip)}
					aria-label='Information about Team of the Week'
				>
					<svg 
						xmlns='http://www.w3.org/2000/svg' 
						fill='none' 
						viewBox='0 0 24 24' 
						strokeWidth={1.5} 
						stroke='currentColor' 
						className='w-5 h-5 text-dorkinians-yellow cursor-pointer touch-manipulation'
					>
						<path strokeLinecap='round' strokeLinejoin='round' d='m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z' />
					</svg>
					{showInfoTooltip && (
						<TooltipSurface className='absolute top-full right-0 mt-2 w-64 text-center z-50 pointer-events-none'>
							Select a week filter to begin reviewing past teams of the week. Or click on a player to see more details.
							<div className='absolute bottom-full right-4 w-0 h-0 border-l-4 border-r-4 border-b-4 border-transparent' style={{ borderBottomColor: 'var(--tooltip-bg)' }}></div>
						</TooltipSurface>
					)}
				</button>
			</div>

			{/* Filters */}
			{!(loading || !totwData || appConfig.forceSkeletonView) && (
				<div className='flex flex-row justify-center gap-2 min-[380px]:gap-4 mb-6 w-full'>
					<div className='w-[34%] shrink-0 md:w-full md:max-w-[14rem] md:shrink'>
						<Listbox value={selectedSeason} onChange={setSelectedSeason}>
							<div className='relative'>
								<Listbox.Button data-testid="totw-season-selector" className='relative w-full cursor-default dark-dropdown py-2 pl-3 pr-8 text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-[0.65rem] md:text-sm'>
									<span className={`block truncate ${selectedSeason ? "text-white" : "text-yellow-300"}`}>
										{selectedSeason || "Select season..."}
									</span>
									<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
										<ChevronUpDownIcon className='h-4 w-4 text-yellow-300' aria-hidden='true' />
									</span>
								</Listbox.Button>
								<Listbox.Options className='absolute z-[9999] mt-1 max-h-60 w-full max-w-[min(100vw-1rem,22rem)] overflow-auto dark-dropdown py-1 text-base shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none text-[0.65rem] md:text-sm'>
									{seasons.map((season) => (
										<Listbox.Option
											key={season}
											data-testid={`totw-season-option-${season}`}
											className={({ active }) =>
												`relative cursor-default select-none dark-dropdown-option py-2 pl-3 pr-9 ${active ? "hover:bg-yellow-400/10 text-yellow-300" : "text-white"}`
											}
											value={season}>
											{({ selected }) => (
												<span className={`block truncate ${selected ? "font-medium" : "font-normal"}`}>
													{season}
												</span>
											)}
										</Listbox.Option>
									))}
								</Listbox.Options>
							</div>
						</Listbox>
					</div>
					<div className='min-w-0 flex-1 md:w-full md:max-w-[18.2rem]'>
						<Listbox
							value={selectedWeek || 0}
							onChange={(newWeek) => {
								setSelectedWeek(newWeek);
							}}
							disabled={isAllTimeSelected}>
							<div className='relative'>
								<Listbox.Button 
									data-testid="totw-week-selector" 
									className={`relative w-full cursor-default dark-dropdown py-2 pl-3 pr-8 text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-[0.65rem] md:text-sm ${isAllTimeSelected ? "opacity-50 cursor-not-allowed" : ""}`}
									aria-disabled={isAllTimeSelected}
								>
									<span className={`block truncate ${selectedWeek ? "text-white" : "text-yellow-300"}`}>
										{isAllTimeSelected ? (
											"Team of the Season"
										) : weeks.length === 0 ? (
											<Skeleton height={16} width={100} />
										) : selectedWeek === 0 ? (
											"Team of the Season"
										) : selectedWeek ? (
											`Week ${selectedWeek}${weeks.find(w => w.week === selectedWeek) ? ` (${weeks.find(w => w.week === selectedWeek)?.dateLookup || ''})` : ''}`
										) : (
											"Select week..."
										)}
									</span>
									<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
										<ChevronUpDownIcon className='h-4 w-4 text-yellow-300' aria-hidden='true' />
									</span>
								</Listbox.Button>
								{!isAllTimeSelected && (
									<Listbox.Options className='absolute z-[9999] mt-1 max-h-60 w-full max-w-[min(100vw-1rem,22rem)] overflow-auto dark-dropdown py-1 text-base shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none text-[0.65rem] md:text-sm'>
										{weeks.length === 0 ? (
											<Listbox.Option value={0} className='relative cursor-default select-none dark-dropdown-option py-2 pl-3 pr-9 text-white'>
												<Skeleton height={16} width={100} />
											</Listbox.Option>
										) : (
											weeks.map((week) => (
												<Listbox.Option
													key={week.week}
													data-testid={`totw-week-option-${week.week}`}
													className={({ active }) =>
														`relative cursor-default select-none dark-dropdown-option py-2 pl-3 pr-9 ${active ? "hover:bg-yellow-400/10 text-yellow-300" : "text-white"}`
													}
													value={week.week}>
													{({ selected }) => (
														<span className={`block truncate ${selected ? "font-medium" : "font-normal"}`}>
															{week.week === 0 ? "Team of the Season" : `Week ${week.week} (${week.dateLookup || ''})`}
														</span>
													)}
												</Listbox.Option>
											))
										)}
									</Listbox.Options>
								)}
							</div>
						</Listbox>
					</div>
				</div>
			)}


			{/* Summary Statistics and Pitch Visualization */}
			{/* With the new look the old XI stays on the pitch until the next one is ready to come on */}
			{((loading && !matchday) || !totwData || appConfig.forceSkeletonView) ? (
				<div data-testid="loading-skeleton">
					<div className='lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(220px,320px)] lg:gap-6 lg:items-start'>
						<div className='min-w-0'>
							<TOTWPitchSkeleton />
							{matchday ? <Skeleton height={44} width={148} className='mx-auto mt-4' /> : null}
						</div>
						<div className={`${matchday ? "" : "hidden"} lg:block mb-6 lg:mb-0 min-w-0 mt-4 lg:mt-0`}>
							<div className='mb-2'>
								<Skeleton height={16} width={128} className={matchday ? "mx-auto lg:mx-0" : undefined} />
							</div>
							<div className={`grid gap-2 ${matchday ? "grid-cols-5 md:grid-cols-10 lg:grid-cols-2" : "grid-cols-2"}`}>
								{Array.from({ length: 10 }).map((_, index) => (
									<div
										key={`totw-previous-week-skeleton-${index}`}
										className='rounded-md border border-white/20 bg-white/5 px-1 py-1.5 text-center'
									>
										<Skeleton height={10} width={26} className='mx-auto mb-1' />
										<Skeleton height={20} width={34} className='mx-auto mb-1' />
										<Skeleton height={9} width={52} className='mx-auto' />
									</div>
								))}
							</div>
						</div>
					</div>
				</div>
			) : (
				<div
					className={
						showPreviousWeeksStrip
							? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(220px,320px)] lg:gap-6 lg:items-start"
							: ""
					}>
					<div className='min-w-0'>
					<div ref={shareCaptureRef} data-testid='totw-share-capture' aria-busy={loading} data-points-shell className={`relative ${loading ? "pointer-events-none" : ""}`}>
						{/* Summary Statistics */}
						<div className={`flex flex-row flex-nowrap ${matchday ? "gap-4" : "gap-8"} md:gap-20 mb-6 justify-center small-fit`}>
							<div className={`text-center flex flex-col md:w-auto ${matchday ? "justify-center" : ""}`}>
								<div className='h-5 mb-2 flex items-center justify-center'>
									<p className='text-gray-300 font-bold text-xs md:text-sm'>TOTW TOTAL POINTS</p>
								</div>
								<div className={`flex-none flex items-center justify-center ${matchday ? "" : "max-md:flex-1 max-md:items-end"}`}>
									<p className='text-7xl md:text-8xl font-bold text-gray-300 leading-none'>{matchday ? <span ref={totalRef} className='inline-block tabular-nums' data-value={Math.round(totwData?.totwScore || 0)}>{Math.round(totwData?.totwScore || 0)}</span> : Math.round(totwData?.totwScore || 0)}</p>
								</div>
								<p className='text-gray-300 mt-2 text-[0.65rem] md:text-xs whitespace-nowrap'>Number Players Played: {totwData?.playerCount || 0}</p>
							</div>
							<div className='flex flex-col items-center flex-shrink-0'>
								{totwData?.starMan && (
									matchday ? (
										<StarCover playKey={`${selectedSeason}:${selectedWeek}:${totwData.starMan}`} name={totwData.starMan} points={Math.round(totwData.starManScore)} onOpen={() => handlePlayerClick(totwData.starMan)} />
									) : (
									<>
										<div className='h-5 mb-2 flex items-center justify-center'>
											<p className='text-gray-300 font-bold text-xs md:text-sm'>STAR MAN</p>
										</div>
										<div className='flex flex-col items-center gap-2 cursor-pointer hover:scale-105 transition-transform' onClick={() => handlePlayerClick(totwData.starMan)}>
											<div className='relative w-12 h-12 md:w-14 md:h-14'>
												<Image
													src='/totw-images/Kit.svg'
													alt='Star Man Kit'
													fill
													className='object-contain'
													priority
												/>
											</div>
											<div className='text-white px-4 py-1 rounded text-center' style={{ background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05))' }}>
												<div className='text-xs md:text-sm'>{totwData.starMan}</div>
												<div className='font-bold mt-1 text-xs md:text-sm'>{Math.round(totwData.starManScore)}</div>
											</div>
										</div>
									</>
									)
								)}
							</div>
						</div>

						{/* Pitch Visualization */}
						<Reveal playKey='totw-chalk' length={3950} className='sc-walk'>
						<div ref={pitchContainerRef} data-encore='team' className='relative w-full mb-4 overflow-hidden' style={{ minHeight: '450px', aspectRatio: '16/9.6' }}>
						{/* Pitch Background */}
						<div className='absolute inset-0 w-full h-[110%]'>
							<Image
								src={matchday ? "/totw-images/TOTWGrass.svg" : "/totw-images/TOTWBackground.svg"}
								alt='Football Pitch'
								fill
								className='object-cover w-full h-full'
								style={{ objectPosition: 'center top' }}
								priority
							/>
						</div>

						{matchday ? (
							<>
								<ChalkLines />
								<PitchBall pitch={pitchContainerRef} />
								<PointsFly pitch={pitchContainerRef} total={totalRef} teamKey={teamOnPitch} />
							</>
						) : null}

						{/* Players */}
							{playersInFormation.map((player, index) => {
							const position = getPlayerPosition(formation, player.posKey);
							if (!position) return null;

							const isGoalkeeper = player.position === "GK";
							const rowY = Math.round(position.y);
							const dimensions = rowDimensions.get(rowY) || { width: 60, height: 50 };
							
							// Adjust position for 4-player rows
							let adjustedX = position.x;
							const rowData = rowPlayerData.get(rowY);
							if (rowData && rowData.playerCount === 4) {
								// Find this player's index in the sorted row
								const playerInRow = rowData.players.find(p => p.index === index);
								if (playerInRow) {
									const positionInRow = rowData.players.indexOf(playerInRow);
									// Position 0 = leftmost (outside), 1 = left inner, 2 = right inner, 3 = rightmost (outside)
									if (positionInRow === 0) {
										// Leftmost: move wider (left) - reduced spread
										adjustedX = position.x - 2.5;
									} else if (positionInRow === 1) {
										// Left inner: move narrower (right) - move closer to center
										adjustedX = position.x + 2.5;
									} else if (positionInRow === 2) {
										// Right inner: move narrower (left) - move closer to center
										adjustedX = position.x - 2.5;
									} else if (positionInRow === 3) {
										// Rightmost: move wider (right) - reduced spread
										adjustedX = position.x + 2.5;
									}
								}
							}

							return (
								<div
									key={`${player.name}-${index}`}
									data-testid="totw-player"
									data-points={Math.round(player.ftp)}
									className='absolute cursor-pointer hover:scale-110 hover:opacity-80 transition-transform transition-opacity z-10'
									style={{
										left: `${adjustedX}%`,
										top: `${position.y}%`,
										transform: "translate(-50%, -50%)",
										...step(Number(player.posKey.slice(-1)) - 1, { "--line": ["gk", "def", "mid", "fwd"].findIndex((line) => player.posKey.startsWith(line)) }),
									}}
									onClick={() => handlePlayerClick(player.name)}
								>
									<div className='flex flex-col items-center'>
										<div className='relative w-12 h-12 md:w-14 md:h-14 mb-1'>
											<Image
												src={isGoalkeeper ? "/totw-images/KeeperKit.svg" : "/totw-images/Kit.svg"}
												alt={`${player.name} kit`}
												fill
												className='object-contain'
												priority={isGoalkeeper}
												loading={isGoalkeeper ? undefined : "lazy"}
											/>
										</div>
										<div 
											className='bg-green-600 text-white rounded text-center' 
											style={{ 
												backgroundColor: matchday ? 'rgba(6, 32, 15, 0.82)' : 'rgba(28, 136, 65, 0.95)',
												width: `${dimensions.width - (matchday ? 4 : 0)}px`,
												minWidth: `${dimensions.width - (matchday ? 4 : 0)}px`,
												maxWidth: `${dimensions.width - (matchday ? 4 : 0)}px`,
												height: `${dimensions.height}px`,
												overflow: 'hidden',
												wordWrap: 'break-word',
												paddingLeft: matchday ? '3px' : '6px',
												paddingRight: matchday ? '3px' : '6px',
												paddingTop: '4px',
												paddingBottom: '4px',
												display: 'flex',
												flexDirection: 'column',
												justifyContent: 'center',
												alignItems: 'center',
											}}
										>
											<div className={matchday ? "w-full truncate text-xs leading-tight" : "whitespace-nowrap leading-tight text-[0.625rem] overflow-hidden"}>
												{(() => {
													const formattedName = formatPlayerName(player.name);
													if (matchday) return formattedName;
													// For 4-player rows, truncate to 11 characters with ".."
													if (rowData && rowData.playerCount === 4 && formattedName.length > 11) {
														return formattedName.substring(0, 11) + "..";
													}
													// For 5-player rows, truncate to 8 characters with ".."
													if (rowData && rowData.playerCount === 5 && formattedName.length > 8) {
														return formattedName.substring(0, 8) + "..";
													}
													return formattedName;
												})()}
											</div>
											<div className='font-bold mt-0.5 text-xs md:text-sm'>
												{(!loading || matchday) && totwData && Math.round(player.ftp)}
											</div>
										</div>
									</div>
								</div>
							);
							})}
						</div>
						</Reveal>
					</div>

					<div className={`flex justify-center ${showPreviousWeeksStrip ? "mb-4 lg:mb-2" : "mb-2"}`}>
						<Button
							variant='secondary'
							size='sm'
							data-testid='totw-share-button'
							className='min-h-[44px]'
							iconLeft={<ShareIcon className='h-5 w-5' />}
							onClick={() => void handleShareTOTW()}
							disabled={isSharingTOTW}>
							{isSharingTOTW ? "Preparing..." : "Share TOTW"}
						</Button>
					</div>
					</div>

					{/* Previous 10 weeks score strip (Feature 15) - right column on lg, full width below on smaller screens */}
					{showPreviousWeeksStrip && (
						<div id='totw-previous-weeks-strip' data-testid='totw-previous-weeks-strip' className='mb-6 lg:mb-0 min-w-0 mt-2 lg:mt-0'>
							<h3 className='section-title text-center lg:text-left text-gray-200 font-semibold text-xs md:text-sm mb-2'>Previous 10 Weeks</h3>
							<Reveal
								playKey={`totw-strip:${previousTenWeeks.map((w) => `${w.week}-${w.totwScore}`).join("/")}`}
								length={flapEnd(previousTenWeeks.length) + 900}
								className='grid grid-cols-5 md:grid-cols-10 lg:grid-cols-2 gap-2'
								style={step(0, { "--at": `${flapEnd(previousTenWeeks.length) + 60}ms` })}>
								{previousTenWeeks.map((weekItem, weekIndex) => (
									<button
										key={weekItem.week}
										type='button'
										data-testid='totw-previous-week-box'
										data-week-target={String(weekItem.week)}
										onClick={() => {
											setSelectedWeek(weekItem.week);
										}}
										className={`rounded-md border border-white/20 bg-white/5 hover:bg-white/10 transition-colors px-1 py-1.5 text-center ${matchday && weekItem === bestPreviousWeek ? "sc-week-best" : ""}`}
										aria-label={`Open Team of the Week for week ${weekItem.week}${weekItem.dateLookup ? `, ${weekItem.dateLookup}` : ""}`}>
										<p className='text-[10px] md:text-xs lg:text-[10px] text-white/80'>W{weekItem.week}</p>
										<p className='text-sm md:text-base lg:text-sm font-semibold text-dorkinians-yellow leading-tight'>
											{matchday ? <FlapScore value={Math.round(Number(weekItem.totwScore || 0))} index={weekIndex} /> : Math.round(Number(weekItem.totwScore || 0))}
										</p>
										<p className='text-[9px] md:text-[10px] text-white/60 truncate'>{matchday ? dayAndMonth(weekItem.dateLookup) : weekItem.dateLookup || ""}</p>
										{matchday && weekItem === bestPreviousWeek ? <Burst at={flapEnd(previousTenWeeks.length) + 120} count={36} speed={420} /> : null}
									</button>
								))}
								{matchday && bestPreviousWeek ? (
									<p className='sc-after col-span-full text-center text-xs md:text-sm text-gray-200' style={step(0)}>
										Best: week {bestPreviousWeek.week} with <b className='text-dorkinians-yellow'>{Math.round(Number(bestPreviousWeek.totwScore || 0))}</b>
									</p>
								) : null}
							</Reveal>
						</div>
					)}
				</div>
			)}

			{/* Loading Overlay */}
			{loadingPlayerDetails && (
				<div data-testid="loading-skeleton">
					<TOTWPlayerDetailsSkeleton />
				</div>
			)}

			{/* Player Detail Modal */}
			{showModal && selectedPlayer && (playerDetails || aggregatedPlayerStats) && (
				<PlayerDetailModal
					playerName={selectedPlayer}
					matchDetails={playerDetails}
					aggregatedStats={aggregatedPlayerStats}
					totwAppearances={totwAppearances}
					onClose={() => {
						setShowModal(false);
						setSelectedPlayer(null);
						setPlayerDetails(null);
						setAggregatedPlayerStats(null);
						setTotwAppearances(undefined);
					}}
				/>
			)}
		</div>
	);
}
