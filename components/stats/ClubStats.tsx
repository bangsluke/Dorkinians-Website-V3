"use client";

import { BarsArt, ClubGamesSketch, ClubStatsSketch, PairsSketch, PeopleSketch, PositionsArt, Sketch, StreamArt, StreamSketch, TeamCompareSketch, TenureSketch, TopFiveRows } from "@/components/skeletons/Sketches";
import InfoDot from "@/components/ui/InfoDot";
import { teamPeeks } from "@/lib/motion/seasonPeek";
import StatTiles from "@/components/motion/StatTiles";
import { HeadCount, HomeAwayMeet, PairsLink, PitchZones, TenureSteps, uniquePlayerRows } from "@/components/motion/scenes/club";
import { Trio } from "@/components/motion/scenes/player";
import { useNavigationStore, type TeamData } from "@/lib/stores/navigation";
import RadarShape from "@/components/motion/RadarShape";
import { StreakFuses } from "@/components/motion/scenes/honours";
import { step } from "@/components/motion/scenes/shared";
import Reveal from "@/components/motion/Reveal";
import StatTable from "@/components/motion/StatTable";
import RollingNumber from "@/components/motion/RollingNumber";
import TopPlayersShuffle from "@/components/motion/TopPlayersShuffle";
import GoalsTug from "@/components/motion/GoalsTug";
import ResultsRing from "@/components/motion/ResultsRing";
import { nextReplay } from "@/lib/motion/seen";
import { bestTag, TAG_SPACE, useSpringBars } from "@/components/motion/SpringBar";
import { pour } from "@/lib/motion/pour";
import { useMatchday } from "@/lib/motion/preference";
import { statIconSrc } from "@/lib/motion/statIcons";
import { resultColour } from "@/lib/motion/resultColours";
import SankeyStream from "@/components/motion/SankeyStream";
import TitleCards from "@/components/motion/TitleCards";
import { statObject, statsPageConfig, appConfig, calculateCardFineTotal, featureFlags } from "@/config-and-release/config";
import Image from "next/image";
import { useState, useMemo, useEffect, useRef, useCallback, type ReactNode } from "react";
import { cachedFetch, generatePageCacheKey } from "@/lib/utils/pageCache";
import { createPortal } from "react-dom";
import { Listbox } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import FilterPills from "@/components/filters/FilterPills";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ComposedChart, Line, LabelList } from "recharts";
import dynamic from "next/dynamic";
import HomeAwayGauge from "./HomeAwayGauge";

import { safeLocalStorageGet, safeLocalStorageSet } from "@/lib/utils/pwaDebug";
import { UmamiEvents } from "@/lib/analytics/events";
import { trackStatsStatSelected } from "@/lib/analytics/statsTracking";
import { trackEvent } from "@/lib/utils/trackEvent";
import Skeleton from "@/components/skeletons/Bone";
import { StatCardSkeleton, ChartSkeleton, TopPlayersTableSkeleton, RadarChartSkeleton, GameDetailsTableSkeleton, DataTableSkeleton, SankeyChartSkeleton } from "@/components/skeletons";
import { TooltipSurface, TooltipArrow, FloatingTooltipTrigger } from "@/components/ui/Tooltip";
import { log } from "@/lib/utils/logger";
import LazyWhenVisible from "@/components/perf/LazyWhenVisible";
import RecordingsSection from "@/components/stats/RecordingsSection";
import TopPlayersTable from "@/components/stats/TopPlayersTable";
import TopPlayersModal from "@/components/stats/TopPlayersModal";
import {
	getStatTypeLabel,
	normalizeTopPlayer,
	type TopPlayer,
	type TopPlayersStatType,
} from "@/lib/stats/topPlayersUtils";
import { sortClubPartnershipPairs, type ClubPartnershipPair, type PartnershipSortMode } from "@/lib/stats/partnershipSort";
import type { RecordingFixture } from "@/lib/utils/recordingsDisplay";

// Dynamically import ResponsiveSankey to reduce initial bundle size (151 KB -> only loads when needed)
const ResponsiveSankey = dynamic(
	() => import("@nivo/sankey").then((mod) => mod.ResponsiveSankey),
	{
		loading: () => <Sketch as={<StreamArt />} old={<SankeyChartSkeleton noContainer />} />,
		ssr: false,
	}
);
import Button from "@/components/ui/Button";
import ShareStatsButton from "@/components/stats/share/ShareStatsButton";

type StatType = Extract<
	TopPlayersStatType,
	| "appearances"
	| "goals"
	| "assists"
	| "cleanSheets"
	| "mom"
	| "saves"
	| "yellowCards"
	| "redCards"
	| "penaltiesScored"
	| "fantasyPoints"
	| "goalInvolvements"
	| "minutes"
	| "ownGoals"
	| "conceded"
	| "penaltiesMissed"
	| "penaltiesConceded"
	| "penaltiesSaved"
	| "distance"
>;

function StatRow({ statKey, stat, value, teamData }: { statKey: string; stat: any; value: any; teamData: TeamData }) {
	const matchday = useMatchday();
	const [showTooltip, setShowTooltip] = useState(false);
	const [tooltipPosition, setTooltipPosition] = useState<{ top: number; left: number; placement: 'above' | 'below' } | null>(null);
	const timeoutRef = useRef<NodeJS.Timeout | null>(null);
	const rowRef = useRef<HTMLTableRowElement>(null);
	const tooltipRef = useRef<HTMLDivElement | null>(null);

	// Find all scroll containers up the DOM tree
	const findScrollContainers = (element: HTMLElement | null): HTMLElement[] => {
		const containers: HTMLElement[] = [];
		let current: HTMLElement | null = element;
		
		while (current && current !== document.body) {
			const style = window.getComputedStyle(current);
			const overflowY = style.overflowY;
			const overflowX = style.overflowX;
			
			if (overflowY === 'auto' || overflowY === 'scroll' || overflowX === 'auto' || overflowX === 'scroll') {
				containers.push(current);
			}
			
			current = current.parentElement;
		}
		
		return containers;
	};

	const updateTooltipPosition = () => {
		if (!rowRef.current) return;
		
		const rect = rowRef.current.getBoundingClientRect();
		const viewportHeight = window.innerHeight;
		const viewportWidth = window.innerWidth;
		
		// Find scroll containers
		const scrollContainers = findScrollContainers(rowRef.current);
		
		// Calculate tooltip dimensions - use actual if available, otherwise estimate
		let tooltipHeight = 60; // Default estimate
		const tooltipWidth = 256; // w-64 = 16rem = 256px
		
		// Try to measure actual tooltip if it exists
		if (tooltipRef.current) {
			const tooltipRect = tooltipRef.current.getBoundingClientRect();
			tooltipHeight = tooltipRect.height || 60;
		}
		
		// Calculate available space above and below
		const spaceBelow = viewportHeight - rect.bottom;
		const spaceAbove = rect.top;
		const margin = 10; // Minimum margin from viewport edge
		const arrowHeight = 8; // Height of arrow
		const spacing = 8; // Space between row and tooltip
		
		// Determine placement based on available space
		let placement: 'above' | 'below' = 'below';
		let top: number;
		
		const neededSpaceBelow = tooltipHeight + arrowHeight + spacing + margin;
		const neededSpaceAbove = tooltipHeight + arrowHeight + spacing + margin;
		
		if (spaceBelow < neededSpaceBelow && spaceAbove > neededSpaceAbove) {
			// Show above if not enough space below but enough above
			placement = 'above';
			top = rect.top + window.scrollY - tooltipHeight - arrowHeight - spacing;
		} else if (spaceBelow >= neededSpaceBelow) {
			// Show below if enough space
			placement = 'below';
			top = rect.bottom + window.scrollY + spacing;
		} else {
			// Default to above if neither has enough space (prefer above to avoid going off bottom)
			placement = 'above';
			top = Math.max(margin, rect.top + window.scrollY - tooltipHeight - arrowHeight - spacing);
		}
		
		// Calculate horizontal position (center on row, but keep within viewport)
		let left = rect.left + window.scrollX + (rect.width / 2) - (tooltipWidth / 2);
		
		// Ensure tooltip stays within viewport with margin
		if (left < window.scrollX + margin) {
			left = window.scrollX + margin;
		} else if (left + tooltipWidth > window.scrollX + viewportWidth - margin) {
			left = window.scrollX + viewportWidth - tooltipWidth - margin;
		}
		
		setTooltipPosition({ top, left, placement });
	};

	// Update position when tooltip becomes visible (to measure actual dimensions)
	useEffect(() => {
		if (showTooltip) {
			// Use a small delay to ensure tooltip is rendered and we can measure it
			const timeoutId = setTimeout(() => {
				updateTooltipPosition();
			}, 0);
			return () => clearTimeout(timeoutId);
		}
	}, [showTooltip]);

	// Add scroll listeners
	useEffect(() => {
		if (!showTooltip || !rowRef.current) return;
		
		const scrollContainers = findScrollContainers(rowRef.current);
		const handleScroll = () => {
			updateTooltipPosition();
		};
		
		// Add listeners to window and all scroll containers
		window.addEventListener('scroll', handleScroll, true);
		scrollContainers.forEach(container => {
			container.addEventListener('scroll', handleScroll, true);
		});
		
		return () => {
			window.removeEventListener('scroll', handleScroll, true);
			scrollContainers.forEach(container => {
				container.removeEventListener('scroll', handleScroll, true);
			});
		};
	}, [showTooltip]);

	useEffect(() => {
		return () => {
			if (timeoutRef.current) {
				clearTimeout(timeoutRef.current);
			}
		};
	}, []);

	const handleMouseEnter = () => {
		updateTooltipPosition();
		// Use animation token: --delay-tooltip-mouse (300ms)
		timeoutRef.current = setTimeout(() => {
			setShowTooltip(true);
		}, 300);
	};

	const handleMouseLeave = () => {
		if (timeoutRef.current) {
			clearTimeout(timeoutRef.current);
			timeoutRef.current = null;
		}
		setShowTooltip(false);
		setTooltipPosition(null);
	};

	const handleTouchStart = () => {
		if (timeoutRef.current) {
			clearTimeout(timeoutRef.current);
			timeoutRef.current = null;
		}
		updateTooltipPosition();
		timeoutRef.current = setTimeout(() => {
			setShowTooltip(true);
		}, 500);
	};

	const handleTouchEnd = () => {
		if (timeoutRef.current) {
			clearTimeout(timeoutRef.current);
			timeoutRef.current = null;
		}
		setShowTooltip(false);
		setTooltipPosition(null);
	};

	return (
		<>
			<tr
				ref={rowRef}
				className='border-b border-white/10 hover:bg-white/5 transition-colors relative group cursor-help'
				onMouseEnter={handleMouseEnter}
				onMouseLeave={handleMouseLeave}
				onTouchStart={handleTouchStart}
				onTouchEnd={handleTouchEnd}>
				<td className='px-3 md:px-4 py-2 md:py-3'>
					<div className='flex items-center justify-center w-6 h-6 md:w-8 md:h-8'>
						<Image
							src={statIconSrc(stat.iconName, matchday, statKey)}
							alt={stat.displayText}
							width={24}
							height={24}
							className='w-6 h-6 md:w-8 md:h-8 object-contain'
						/>
					</div>
				</td>
				<td className='px-3 md:px-4 py-2 md:py-3'>
					<span className='text-white font-medium text-xs md:text-sm'>{stat.displayText}</span>
				</td>
				<td className='px-3 md:px-4 py-2 md:py-3 text-right'>
					<span className='text-white font-mono text-xs md:text-sm'>
						<RollingNumber value={formatStatValue(value, stat.statFormat, stat.numberDecimalPlaces, (stat as any).statUnit)} />
					</span>
				</td>
			</tr>
			{showTooltip && tooltipPosition && typeof document !== 'undefined' && createPortal(
				<TooltipSurface
					ref={tooltipRef}
					className='fixed z-[9999] w-64 text-center pointer-events-none'
					style={{
						top: `${tooltipPosition.top}px`,
						left: `${tooltipPosition.left}px`
					}}>
					<TooltipArrow placement={tooltipPosition.placement === 'above' ? 'above' : 'below'} />
					{stat.description}
				</TooltipSurface>,
				document.body
			)}
		</>
	);
}

function formatStatValue(value: any, statFormat: string, decimalPlaces: number, statUnit?: string): string {
	if (value === null || value === undefined) return "N/A";

	// Helper to convert Neo4j Integer objects or any value to a number
	const toNumber = (val: any): number => {
		if (val === null || val === undefined) return 0;
		if (typeof val === "number") {
			if (isNaN(val)) return 0;
			return val;
		}
		// Handle Neo4j Integer objects
		if (typeof val === "object") {
			if ("toNumber" in val && typeof val.toNumber === "function") {
				return val.toNumber();
			}
			if ("low" in val && "high" in val) {
				// Neo4j Integer format: low + high * 2^32
				const low = val.low || 0;
				const high = val.high || 0;
				return low + high * 4294967296;
			}
		}
		const num = Number(val);
		return isNaN(num) ? 0 : num;
	};

	const numValue = toNumber(value);

	let formattedValue: string;
	switch (statFormat) {
		case "Integer":
			formattedValue = Math.round(numValue).toLocaleString();
			break;
		case "Decimal1":
			formattedValue = numValue.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
			break;
		case "Decimal2":
			formattedValue = numValue.toLocaleString('en-US', { minimumFractionDigits: decimalPlaces, maximumFractionDigits: decimalPlaces });
			break;
		case "Percentage":
			formattedValue = `${Math.round(numValue).toLocaleString()}%`;
			break;
		case "String":
			formattedValue = String(value);
			break;
		default:
			formattedValue = String(value);
	}

	return statUnit ? `${formattedValue} ${statUnit}` : formattedValue;
}

// Helper to convert TeamData values to numbers
function toNumber(val: any): number {
	if (val === null || val === undefined) return 0;
	if (typeof val === "number") {
		if (isNaN(val)) return 0;
		return val;
	}
	if (typeof val === "object") {
		if ("toNumber" in val && typeof val.toNumber === "function") {
			return val.toNumber();
		}
		if ("low" in val && "high" in val) {
			const low = val.low || 0;
			const high = val.high || 0;
			return low + high * 4294967296;
		}
	}
	const num = Number(val);
	return isNaN(num) ? 0 : num;
}

function formatStreakDate(dateIso: string | null | undefined): string {
	if (!dateIso) return "";
	const [year, month, day] = String(dateIso).split("-");
	if (!year || !month || !day) return String(dateIso);
	return `${day}/${month}/${year}`;
}

function formatStreakRange(startDate: string | null | undefined, endDate: string | null | undefined): string {
	const start = formatStreakDate(startDate);
	const end = formatStreakDate(endDate);
	if (!start && !end) return "";
	if (start && end) return start === end ? ` (${start})` : ` (${start} - ${end})`;
	return ` (${start || end})`;
}

export default function ClubStats() {
	const matchday = useMatchday();
	const {
		selectedPlayer,
		cachedPlayerData,
		playerFilters,
		currentStatsSubPage,
		filterData,
		shouldShowDataTable,
		setDataTableMode,
		getCachedPageData,
		setCachedPageData,
		hasUnsavedFilters,
		isFilterSidebarOpen,
		selectPlayer,
		setMainPage,
		setStatsSubPage,
	} = useNavigationStore();

	const [teamData, setTeamData] = useState<TeamData | null>(null);
	// Loading until told otherwise, so "No team data" is never flashed before the first answer
	const [isLoadingTeamData, setIsLoadingTeamData] = useState(true);
	
	// Top players table state
	const [selectedStatType, setSelectedStatType] = useState<StatType>(() => {
		if (typeof window !== "undefined") {
			const saved = localStorage.getItem("club-stats-top-players-stat-type");
			const validStatTypes: StatType[] = ["appearances", "goals", "assists", "cleanSheets", "mom", "saves", "yellowCards", "redCards", "penaltiesScored", "fantasyPoints", "goalInvolvements", "minutes", "ownGoals", "conceded", "penaltiesMissed", "penaltiesConceded", "penaltiesSaved", "distance"];
			if (saved && validStatTypes.includes(saved as StatType)) {
				return saved as StatType;
			}
		}
		return "appearances";
	});
	const [topPlayers, setTopPlayers] = useState<TopPlayer[]>([]);
	const [isLoadingTopPlayers, setIsLoadingTopPlayers] = useState(false);
	const [isTopPlayersModalOpen, setIsTopPlayersModalOpen] = useState(false);

	// State for view mode toggle - initialize from localStorage
	const [isDataTableMode, setIsDataTableMode] = useState<boolean>(() => {
		if (typeof window !== "undefined") {
			const saved = safeLocalStorageGet("club-stats-view-mode");
			if (saved === "true") return true;
			if (saved === "false") return false;
		}
		return false;
	});

	// Handle data table mode from navigation store
	useEffect(() => {
		if (shouldShowDataTable) {
			setIsDataTableMode(true);
			setDataTableMode(false); // Clear the flag after use
		}
	}, [shouldShowDataTable, setDataTableMode]);

	// Persist view mode to localStorage when it changes
	useEffect(() => {
		if (typeof window !== "undefined") {
			safeLocalStorageSet("club-stats-view-mode", isDataTableMode ? "true" : "false");
		}
	}, [isDataTableMode]);

	// Team comparison state
	const [teamComparisonData, setTeamComparisonData] = useState<any[]>([]);
	const [isLoadingTeamComparison, setIsLoadingTeamComparison] = useState(false);
	/** Defer the team comparison until idle so key club stats win the network. */
	const [teamComparisonFetchEnabled, setTeamComparisonFetchEnabled] = useState(false);
	const [visibleTeams, setVisibleTeams] = useState<Set<string>>(new Set());
	const [clickedCategory, setClickedCategory] = useState<string | null>(null);

	// Player distribution state
	const [playerDistributionData, setPlayerDistributionData] = useState<any>(null);
	const [isLoadingPlayerDistribution, setIsLoadingPlayerDistribution] = useState(false);

	// Player tenure state
	const [playerTenureData, setPlayerTenureData] = useState<number[]>([]);
	const [tenureByPlayer, setTenureByPlayer] = useState<{ [playerName: string]: number }>({});
	const [isLoadingPlayerTenure, setIsLoadingPlayerTenure] = useState(false);

	// Position stats state
	const [positionStatsData, setPositionStatsData] = useState<any[]>([]);
	const [isLoadingPositionStats, setIsLoadingPositionStats] = useState(false);
	const [selectedPositionStat, setSelectedPositionStat] = useState<string>("appearances");

	// State for seasonal performance chart
	const [seasonalSelectedStat, setSeasonalSelectedStat] = useState<string>("Games");
	const [seasonalStats, setSeasonalStats] = useState<any[]>([]);
	const [isLoadingSeasonalStats, setIsLoadingSeasonalStats] = useState(false);
	const [showTrend, setShowTrend] = useState(true);

	// State for game details
	const [gameDetails, setGameDetails] = useState<any>(null);
	const [isLoadingGameDetails, setIsLoadingGameDetails] = useState(false);

	// State for unique player stats
	const [uniquePlayerStats, setUniquePlayerStats] = useState<any>(null);
	const [isLoadingUniqueStats, setIsLoadingUniqueStats] = useState(false);

	const [clubPartnerships, setClubPartnerships] = useState<ClubPartnershipPair[]>([]);
	const [isLoadingClubPartnerships, setIsLoadingClubPartnerships] = useState(false);
	const [clubPartnershipSortMode, setClubPartnershipSortMode] = useState<PartnershipSortMode>("bestWinRate");
	const [clubPairsPlay, setClubPairsPlay] = useState(0);

	const [clubRecordings, setClubRecordings] = useState<RecordingFixture[]>([]);

	const showClubRecordingsTeamColumn = useMemo(() => !playerFilters?.teams?.length, [playerFilters?.teams]);

	// Track last fetched filters to implement caching
	const lastFetchedFiltersRef = useRef<string | null>(null);

	// Hard-coded page heading
	const pageHeading = "Club Stats";

	// Get stats to display for current page
	const statsToDisplay = useMemo(() => {
		return [...(statsPageConfig[currentStatsSubPage]?.statsToDisplay || [])];
	}, [currentStatsSubPage]);

	// Filter statObject entries to only include stats in statsToDisplay
	const filteredStatEntries = useMemo(() => {
		return Object.entries(statObject).filter(([key]) => statsToDisplay.includes(key as keyof typeof statObject));
	}, [statsToDisplay]);

	// Transform teamData into pie chart data format
	const pieChartData = useMemo(() => {
		if (!teamData) return [];
		
		const wins = teamData.wins || 0;
		const draws = teamData.draws || 0;
		const losses = teamData.losses || 0;
		
		return [
			{ name: "Wins", value: wins, color: resultColour("W", matchday) },
			{ name: "Draws", value: draws, color: resultColour("D", matchday) },
			{ name: "Losses", value: losses, color: resultColour("L", matchday) },
		].filter(item => item.value > 0);
	}, [teamData, matchday]);

	// Save selectedStatType to localStorage when it changes
	useEffect(() => {
		if (typeof window !== "undefined") {
			localStorage.setItem("club-stats-top-players-stat-type", selectedStatType);
		}
	}, [selectedStatType]);

	// Priority 1: Above fold on mobile - Key Club Stats section
	// Fetch team data when filters are applied
	// Use JSON.stringify to detect filter changes even if object reference doesn't change
	const filtersKey = JSON.stringify(playerFilters || {});
	
	useEffect(() => {
		if (!playerFilters) return;
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open
		
		// Check if we already have data for this filter combination
		if (teamData && lastFetchedFiltersRef.current === filtersKey) {
			return; // Data already loaded for these filters, skip fetch
		}

		const fetchTeamData = async () => {
			setIsLoadingTeamData(true);
			try {
				const { getCsrfHeaders } = await import("@/lib/middleware/csrf");
				const csrfHeaders = getCsrfHeaders();
				
				const requestBody = {
					teamName: "Whole Club",
					filters: playerFilters,
				};
				
				const cacheKey = generatePageCacheKey("stats", "club-stats", "team-data-filtered", requestBody);
				
				const data = await cachedFetch("/api/team-data-filtered", {
					method: "POST",
					body: requestBody,
					headers: csrfHeaders,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				
				setTeamData(data.teamData);
				lastFetchedFiltersRef.current = filtersKey; // Store the filters key for this data
			} catch (error) {
				console.error("Error fetching team data:", error);
				setTeamData(null);
				lastFetchedFiltersRef.current = null;
			} finally {
				setIsLoadingTeamData(false);
			}
		};

		fetchTeamData();
	}, [filtersKey, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Enable team comparison fetch after idle so Whole Club key stats are not starved.
	useEffect(() => {
		if (!playerFilters) return;
		if (hasUnsavedFilters || isFilterSidebarOpen) {
			setTeamComparisonFetchEnabled(false);
			return;
		}
		setTeamComparisonFetchEnabled(false);
		let idleId: number | undefined;
		let timeoutId: ReturnType<typeof setTimeout> | undefined;
		const enable = (): void => {
			setTeamComparisonFetchEnabled(true);
		};
		if (typeof requestIdleCallback !== "undefined") {
			idleId = requestIdleCallback(enable, { timeout: 2500 });
		} else {
			timeoutId = setTimeout(enable, 1500);
		}
		return () => {
			if (idleId !== undefined && typeof cancelIdleCallback !== "undefined") {
				cancelIdleCallback(idleId);
			}
			if (timeoutId !== undefined) {
				clearTimeout(timeoutId);
			}
		};
	}, [filtersKey, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Priority 1 (deferred): Team Comparison, one request for all teams
	useEffect(() => {
		if (!playerFilters || !teamComparisonFetchEnabled) return;
		if (hasUnsavedFilters || isFilterSidebarOpen) return;

		const fetchTeamComparison = async () => {
			setIsLoadingTeamComparison(true);
			try {
				const { getCsrfHeaders } = await import("@/lib/middleware/csrf");
				const csrfHeaders = getCsrfHeaders();
				
				const teams = ["1st XI", "2nd XI", "3rd XI", "4th XI", "5th XI", "6th XI", "7th XI", "8th XI"];
				// The team filter is cleared so that each team is compared on the other filters alone
				const requestBody = { teamNames: teams, filters: { ...playerFilters, teams: [] } };
				const data = await cachedFetch("/api/team-data-filtered", {
					method: "POST",
					body: requestBody,
					headers: csrfHeaders,
					cacheKey: generatePageCacheKey("stats", "club-stats", "team-comparison", requestBody),
					getCachedPageData,
					setCachedPageData,
				});
				const validResults: any[] = data.teams ?? [];
				setTeamComparisonData(validResults);
				// Eight shapes on top of each other cannot be told apart, so it starts with two
				setVisibleTeams(new Set(validResults.slice(0, matchday ? 2 : undefined).map((r: any) => r.team)));
			} catch (error) {
				log("error", "Error fetching team comparison data:", error);
				setTeamComparisonData([]);
			} finally {
				setIsLoadingTeamComparison(false);
			}
		};

		fetchTeamComparison();
	}, [teamComparisonFetchEnabled, filtersKey, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Priority 2: Above fold on desktop - Top Players section
	// Fetch top players when filters or stat type changes
	useEffect(() => {
		if (!playerFilters) return;
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open
		
		const fetchTopPlayers = async () => {
			setIsLoadingTopPlayers(true);
			log("info", `[ClubStats] Fetching top players for statType: ${selectedStatType}`, {
				filters: playerFilters,
				filtersKey,
			});
			
			try {
				const requestBody = {
					filters: playerFilters,
					statType: selectedStatType,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "top-players-stats", requestBody);
				const data = await cachedFetch("/api/top-players-stats", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				log("info", `[ClubStats] Received ${data.players?.length || 0} players for statType: ${selectedStatType}`, data.players);
				setTopPlayers((data.players || []).map((p: Partial<TopPlayer>) => normalizeTopPlayer(p)));
			} catch (error) {
				log("error", "[ClubStats] Error fetching top players:", error);
				setTopPlayers([]);
			} finally {
				setIsLoadingTopPlayers(false);
			}
		};

		fetchTopPlayers();
	}, [filtersKey, selectedStatType, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Priority 2: Above fold on desktop - Stats Distribution section
	// Fetch position stats data
	useEffect(() => {
		if (!playerFilters) return;
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open

		const fetchPositionStats = async () => {
			setIsLoadingPositionStats(true);
			try {
				const { getCsrfHeaders } = await import("@/lib/middleware/csrf");
				const csrfHeaders = getCsrfHeaders();
				
				const requestBody = {
					filters: playerFilters,
					statType: selectedPositionStat,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "club-position-stats", requestBody);
				const data = await cachedFetch("/api/club-position-stats", {
					method: "POST",
					body: requestBody,
					headers: csrfHeaders,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setPositionStatsData(data.stats || []);
			} catch (error) {
				log("error", "Error fetching position stats:", error);
				setPositionStatsData([]);
			} finally {
				setIsLoadingPositionStats(false);
			}
		};

		fetchPositionStats();
	}, [filtersKey, selectedPositionStat, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Check if all seasons are selected
	const allSeasonsSelected = useMemo(() => {
		if (playerFilters?.timeRange?.type === "allTime") return true;
		if (playerFilters?.timeRange?.type === "season" && filterData?.seasons) {
			const selectedSeasons = playerFilters.timeRange.seasons || [];
			const allSeasons = filterData.seasons.map((s: any) => s.season || s);
			return selectedSeasons.length === allSeasons.length && 
				allSeasons.every((season: string) => selectedSeasons.includes(season));
		}
		return false;
	}, [playerFilters?.timeRange, filterData]);

	// Stat options for seasonal chart dropdown
	const statOptions = useMemo(() => [
		{ value: "Games", label: "Games", statKey: "gamesPlayed" },
		{ value: "Wins", label: "Wins", statKey: "wins" },
		{ value: "Goals", label: "Goals", statKey: "goalsScored" },
		{ value: "Goals Conceded", label: "Goals Conceded", statKey: "goalsConceded" },
		{ value: "Clean Sheets", label: "Clean Sheets", statKey: "teamCleanSheets" },
		{ value: "Appearances", label: "Appearances", statKey: "appearances" },
		{ value: "Minutes", label: "Minutes", statKey: "minutes" },
		{ value: "MoM", label: "MoM", statKey: "mom" },
		{ value: "Assists", label: "Assists", statKey: "assists" },
		{ value: "Fantasy Points", label: "Fantasy Points", statKey: "fantasyPoints" },
		{ value: "Yellow Cards", label: "Yellow Cards", statKey: "yellowCards" },
		{ value: "Red Cards", label: "Red Cards", statKey: "redCards" },
		{ value: "Saves", label: "Saves", statKey: "saves" },
		{ value: "Conceded", label: "Conceded", statKey: "conceded" },
		{ value: "Own Goals", label: "Own Goals", statKey: "ownGoals" },
		{ value: "Penalties Scored", label: "Penalties Scored", statKey: "penaltiesScored" },
		{ value: "Penalties Missed", label: "Penalties Missed", statKey: "penaltiesMissed" },
		{ value: "Penalties Conceded", label: "Penalties Conceded", statKey: "penaltiesConceded" },
		{ value: "Penalties Saved", label: "Penalties Saved", statKey: "penaltiesSaved" },
		{ value: "Distance Travelled", label: "Distance Travelled", statKey: "distance" },
	], []);

	// Priority 3: Below fold - Seasonal Performance section
	// Fetch seasonal stats when all seasons selected
	useEffect(() => {
		if (!allSeasonsSelected || !playerFilters) {
			setSeasonalStats([]);
			return;
		}
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open

		const fetchSeasonalStats = async () => {
			setIsLoadingSeasonalStats(true);
			try {
				const requestBody = {
					teamName: "Whole Club",
					filters: playerFilters,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "team-seasonal-stats", requestBody);
				const data = await cachedFetch("/api/team-seasonal-stats", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setSeasonalStats(data.seasonalStats || []);
			} catch (error) {
				log("error", "Error fetching seasonal stats:", error);
			} finally {
				setIsLoadingSeasonalStats(false);
			}
		};

		fetchSeasonalStats();
	}, [allSeasonsSelected, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Priority 3: Below fold - Game Details section
	// Fetch game details when filters change
	useEffect(() => {
		if (!playerFilters) {
			setGameDetails(null);
			return;
		}
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open

		const fetchGameDetails = async () => {
			setIsLoadingGameDetails(true);
			try {
				const requestBody = {
					teamName: "Whole Club",
					filters: playerFilters,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "team-game-details", requestBody);
				const data = await cachedFetch("/api/team-game-details", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setGameDetails(data);
			} catch (error) {
				log("error", "Error fetching game details:", error);
				setGameDetails(null);
			} finally {
				setIsLoadingGameDetails(false);
			}
		};

		fetchGameDetails();
	}, [playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Priority 3: Below fold - Unique Player Stats section
	// Fetch unique player stats when filters change
	useEffect(() => {
		if (!playerFilters) {
			setUniquePlayerStats(null);
			return;
		}
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open

		const fetchUniqueStats = async () => {
			setIsLoadingUniqueStats(true);
			try {
				const requestBody = {
					teamName: "Whole Club",
					filters: playerFilters,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "unique-player-stats", requestBody);
				const data = await cachedFetch("/api/unique-player-stats", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setUniquePlayerStats(data);
			} catch (error) {
				log("error", "Error fetching unique player stats:", error);
				setUniquePlayerStats(null);
			} finally {
				setIsLoadingUniqueStats(false);
			}
		};

		fetchUniqueStats();
	}, [playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Priority 3: Below fold - Top club partnerships (filtered time period)
	useEffect(() => {
		if (!playerFilters) {
			setClubPartnerships([]);
			return;
		}
		if (!featureFlags.clubStatsTopPartnerships) {
			setClubPartnerships([]);
			setIsLoadingClubPartnerships(false);
			return;
		}
		if (hasUnsavedFilters || isFilterSidebarOpen) return;

		const fetchClubPartnerships = async () => {
			setIsLoadingClubPartnerships(true);
			try {
				const requestBody = {
					filters: playerFilters,
					sortMode: clubPartnershipSortMode,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "club-top-partnerships", requestBody);
				const data = await cachedFetch("/api/club-top-partnerships", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setClubPartnerships(Array.isArray(data.partnerships) ? data.partnerships : []);
			} catch (error) {
				log("error", "Error fetching club top partnerships:", error);
				setClubPartnerships([]);
			} finally {
				setIsLoadingClubPartnerships(false);
			}
		};

		fetchClubPartnerships();
	}, [playerFilters, hasUnsavedFilters, isFilterSidebarOpen, clubPartnershipSortMode, getCachedPageData, setCachedPageData]);

	const clubPartnershipsDisplay = useMemo(
		() => sortClubPartnershipPairs(clubPartnerships, clubPartnershipSortMode).slice(0, 10),
		[clubPartnerships, clubPartnershipSortMode],
	);

	// Club recordings (Veo) - whole club + filters; team column when no explicit team filter
	useEffect(() => {
		if (!playerFilters) {
			setClubRecordings([]);
			return;
		}
		if (!featureFlags.clubStatsClubRecordings) {
			setClubRecordings([]);
			return;
		}
		if (hasUnsavedFilters || isFilterSidebarOpen) return;

		const fetchClubRecordings = async () => {
			setClubRecordings([]);
			try {
				const requestBody = {
					teamName: "Whole Club",
					filters: playerFilters,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "team-recordings", requestBody);
				const data = await cachedFetch("/api/team-recordings", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setClubRecordings((data.fixtures || []) as RecordingFixture[]);
			} catch (err) {
				log("error", "Error fetching club recordings:", err);
				setClubRecordings([]);
			}
		};

		fetchClubRecordings();
	}, [playerFilters, hasUnsavedFilters, isFilterSidebarOpen, getCachedPageData, setCachedPageData]);

	// Priority 3: Below fold - Player Distribution section
	// Fetch player distribution data
	useEffect(() => {
		if (!playerFilters) return;
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open

		const fetchPlayerDistribution = async () => {
			setIsLoadingPlayerDistribution(true);
			try {
				const requestBody = {
					filters: playerFilters,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "club-player-distribution", requestBody);
				const data = await cachedFetch("/api/club-player-distribution", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setPlayerDistributionData(data);
			} catch (error) {
				log("error", "Error fetching player distribution:", error);
				setPlayerDistributionData(null);
			} finally {
				setIsLoadingPlayerDistribution(false);
			}
		};

		fetchPlayerDistribution();
	}, [filtersKey, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Priority 3: Below fold - Player Tenure section
	// Fetch player tenure data
	useEffect(() => {
		if (!playerFilters) return;
		if (hasUnsavedFilters || isFilterSidebarOpen) return; // Skip API calls while editing filters or sidebar is open

		const fetchPlayerTenure = async () => {
			setIsLoadingPlayerTenure(true);
			try {
				const requestBody = {
					filters: playerFilters,
				};
				const cacheKey = generatePageCacheKey("stats", "club-stats", "club-player-tenure", requestBody);
				const data = await cachedFetch("/api/club-player-tenure", {
					method: "POST",
					body: requestBody,
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				setPlayerTenureData(data.tenures || []);
				setTenureByPlayer(data.byPlayer || {});
			} catch (error) {
				log("error", "Error fetching player tenure:", error);
				setPlayerTenureData([]);
			} finally {
				setIsLoadingPlayerTenure(false);
			}
		};

		fetchPlayerTenure();
	}, [filtersKey, playerFilters, hasUnsavedFilters, isFilterSidebarOpen]);

	// Calculate linear regression for trendline
	const calculateTrendline = (data: Array<{ name: string; value: number }>) => {
		if (data.length < 2) return [];
		
		const n = data.length;
		let sumX = 0;
		let sumY = 0;
		let sumXY = 0;
		let sumX2 = 0;
		
		data.forEach((point, index) => {
			const x = index;
			const y = point.value;
			sumX += x;
			sumY += y;
			sumXY += x * y;
			sumX2 += x * x;
		});
		
		const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
		const intercept = (sumY - slope * sumX) / n;
		
		return data.map((point, index) => ({
			name: point.name,
			value: slope * index + intercept,
		}));
	};

	// Prepare seasonal chart data with trendline
	const seasonalChartData = useMemo(() => {
		if (!seasonalStats.length) return [];
		const selectedOption = statOptions.find(opt => opt.value === seasonalSelectedStat);
		if (!selectedOption) return [];
		
		const baseData = seasonalStats.map(stat => ({
			name: stat.season,
			value: toNumber(stat[selectedOption.statKey] || 0),
		}));

		// Add trendline values if enabled
		if (showTrend && baseData.length >= 2) {
			const trendlinePoints = calculateTrendline(baseData);
			return baseData.map((point, index) => ({
				...point,
				trendline: Math.max(0, trendlinePoints[index]?.value || 0),
			}));
		}

		return baseData;
	}, [seasonalStats, seasonalSelectedStat, statOptions, showTrend]);


	// Handle stat type selection
	const handleStatTypeSelect = (statType: StatType) => {
		setSelectedStatType(statType);
		trackStatsStatSelected("club-stats", "club-top-players", statType);
	};

	// Prepare chart data (must be at top level for hooks)
	/** New filters: the numbers stay up (dimmed) and move to their new values, rather than starting the page again. */
	const refreshing = matchday && isLoadingTeamData && teamData != null;
	const seasonalSpringBars = useSpringBars(seasonalChartData, { tag: bestTag(seasonalSelectedStat) });
	const distributionSpringBars = useSpringBars(positionStatsData);
	const goalsData = useMemo(() => {
		if (!teamData) return [];
		const goalsScored = toNumber(teamData.goalsScored);
		const goalsConceded = toNumber(teamData.goalsConceded);
		const gamesPlayed = toNumber(teamData.gamesPlayed);
		const goalsScoredPerGame = gamesPlayed > 0 ? (goalsScored / gamesPlayed).toFixed(2) : "0.00";
		const goalsConcededPerGame = gamesPlayed > 0 ? (goalsConceded / gamesPlayed).toFixed(2) : "0.00";
		return [
			{ name: "Goals Scored", value: goalsScored, fill: "#22c55e", perGame: goalsScoredPerGame },
			{ name: "Goals Conceded", value: goalsConceded, fill: "#ef4444", perGame: goalsConcededPerGame },
		];
	}, [teamData]);

	/** The Big Club Numbers tiles again, as the full-panel cards that introduce them. */
	const bigNumberCards = useMemo(() => {
		if (!teamData) return [];
		const minutes = toNumber(teamData.totalMinutes);
		const miles = toNumber(teamData.totalDistance);
		const yellows = toNumber(teamData.totalYellowCards || 0);
		const reds = toNumber(teamData.totalRedCards || 0);
		return [
			...(minutes > 0 ? [{ label: "Total Minutes Played", value: `${(minutes / 525600).toFixed(2)} years`, detail: `${minutes.toLocaleString()} minutes`, scene: "time" as const }] : []),
			...(miles > 0 ? [{ label: "Distance Travelled", value: `${(miles / 238900).toFixed(2)}x to the moon`, detail: `${Math.round(miles).toLocaleString()} miles`, scene: "space" as const }] : []),
			...(yellows + reds > 0 ? [{ label: "Total Cards Cost", value: `£${calculateCardFineTotal(yellows, reds).toLocaleString()}`, detail: "Yellow + Red cards combined", scene: "cards" as const }] : []),
		];
	}, [teamData]);

	const homeAwayData = useMemo(() => {
		if (!teamData) return [];
		return [
			{ name: "Home Games", value: toNumber(teamData.homeGames) },
			{ name: "Home Wins", value: toNumber(teamData.homeWins) },
			{ name: "Home Win %", value: Math.round(toNumber(teamData.homeWinPercentage)) },
			{ name: "Away Games", value: toNumber(teamData.awayGames) },
			{ name: "Away Wins", value: toNumber(teamData.awayWins) },
			{ name: "Away Win %", value: Math.round(toNumber(teamData.awayWinPercentage)) },
		];
	}, [teamData]);

	const keyTeamStatsData = useMemo(() => {
		if (!teamData) return [];
		return [
			{ name: "Games", value: toNumber(teamData.gamesPlayed) },
			{ name: "Clean Sheets", value: toNumber(teamData.cleanSheets) },
			{ name: "Points/Game", value: Number(toNumber(teamData.pointsPerGame).toFixed(2)) },
		];
	}, [teamData]);

	// Custom tooltip formatter to capitalize "value" and show per game
	const customTooltip = ({ active, payload, label }: any) => {
		if (active && payload && payload.length) {
			const displayLabel = label || payload[0].name || payload[0].payload?.name || '';
			const displayValue = payload[0].value || 0;
			// Get perGame from the payload data
			const dataEntry = goalsData.find((e: any) => e.name === displayLabel);
			const perGame = dataEntry?.perGame || payload[0].payload?.perGame || "0.00";
			const gamesPlayed = teamData?.gamesPlayed || 0;
			const uniqueGoalscorers = uniquePlayerStats?.playersWhoScored || 0;
			
			return (
				<TooltipSurface>
					<p className='mb-1 font-medium text-white/90'>{displayLabel}</p>
					<p className='text-white/80'>
						<span className='font-medium text-white/60'>Value:</span> {displayValue}
					</p>
					<p className='text-white/80'>
						<span className='font-medium text-white/60'>Per Game:</span> {perGame}
					</p>
					<p className='text-white/80'>
						<span className='font-medium text-white/60'>Games:</span> {gamesPlayed}
					</p>
					{displayLabel === "Goals Scored" && uniqueGoalscorers > 0 && (
						<p className='text-white/80'>
							<span className='font-medium text-white/60'>Unique Goalscorers:</span> {uniqueGoalscorers}
						</p>
					)}
				</TooltipSurface>
			);
		}
		return null;
	};

	// Custom tooltip for Stats Distribution with comma formatting
	const statsDistributionTooltip = ({ active, payload, label }: any) => {
		if (active && payload && payload.length) {
			const displayLabel = label || payload[0].name || payload[0].payload?.name || '';
			const displayValue = payload[0].value || 0;
			const formattedValue = typeof displayValue === 'number' ? displayValue.toLocaleString('en-US') : displayValue;
			return (
				<TooltipSurface>
					<p className='mb-1 font-medium text-white/90'>{displayLabel}</p>
					<p className='text-white/80'>
						<span className='font-medium text-white/60'>Value:</span> {formattedValue}
					</p>
				</TooltipSurface>
			);
		}
		return null;
	};

	// Helper function to get tooltip content for a category
	const getTooltipContentForCategory = (category: string) => {
		if (!radarChartData.length) return null;
		
		const teamColors = [
			"#f9ed32", // 1s - yellow
			"#3b82f6", // 2s - blue
			"#10b981", // 3s - green
			"#f59e0b", // 4s - orange
			"#ef4444", // 5s - red
			"#8b5cf6", // 6s - purple
			"#ec4899", // 7s - pink
			"#06b6d4", // 8s - cyan
		];
		
		// Find the data point for this category
		const categoryData = radarChartData.find((d: any) => d.category === category);
		if (!categoryData) return null;

		// Get all visible teams and their values
		const visibleTeamEntries = teamComparisonData
			.filter(({ team }: any) => visibleTeams.has(team))
			.map(({ team }: any) => {
				const teamKey = team.replace(" XI", "s");
				const originalIndex = teamComparisonData.findIndex((t: any) => t.team === team);
				const color = teamColors[originalIndex % teamColors.length];
				
				// Get the actual value (not scaled) for display
				const teamData = teamComparisonData.find((t: any) => t.team === team)?.data;
				let actualValue = 0;
				if (teamData) {
					switch (category) {
						case "Games":
							actualValue = toNumber(teamData.gamesPlayed);
							break;
						case "Goals Scored":
							actualValue = toNumber(teamData.goalsScored);
							break;
						case "Goals Conceded":
							actualValue = toNumber(teamData.goalsConceded);
							break;
						case "Distance (Miles)":
							actualValue = toNumber(teamData.totalDistance);
							break;
						case "Wins":
							actualValue = toNumber(teamData.wins);
							break;
						case "Points per Game":
							actualValue = Number(toNumber(teamData.pointsPerGame).toFixed(2));
							break;
						case "Clean Sheets":
							actualValue = toNumber(teamData.cleanSheets);
							break;
						case "Competitions":
							actualValue = toNumber(teamData.numberOfCompetitions);
							break;
						case "Fantasy Points":
							actualValue = toNumber(teamData.totalFantasyPoints);
							break;
					}
				}
				
				return { team, teamKey, color, value: actualValue };
			});

		// Sort entries by value (descending)
		const sortedEntries = visibleTeamEntries.sort((a, b) => b.value - a.value);
		
		return { category, entries: sortedEntries };
	};

	// Custom tooltip for radar chart showing all visible teams
	const radarTooltip = ({ active, payload, label }: any) => {
		const category = (active && label) ? label : clickedCategory;
		if (!category) return null;
		
		const tooltipContent = getTooltipContentForCategory(category);
		if (!tooltipContent) return null;

		return (
			<TooltipSurface>
				<p className='mb-2 font-medium text-white/90'>{tooltipContent.category}</p>
				{tooltipContent.entries.map(({ team, color, value }) => {
					// Format distance values to 0 decimal places with comma separators
					// Format Fantasy Points with comma separators
					let displayValue: string | number = value;
					if (tooltipContent.category === "Distance (Miles)") {
						displayValue = Math.round(value).toLocaleString('en-US');
					} else if (tooltipContent.category === "Fantasy Points") {
						displayValue = Math.round(value).toLocaleString('en-US');
					}
					return (
						<p key={team} style={{ color: color }}>
							{team}: {displayValue}
						</p>
					);
				})}
			</TooltipSurface>
		);
	};

	// Handle label click to show tooltip
	const handleLabelClick = (category: string) => {
		setClickedCategory(category);
		// Clear after 3 seconds
		setTimeout(() => {
			setClickedCategory(null);
		}, 3000);
	};

	// Custom tooltip for Player Tenure (shows "X players" instead of "Value: X")
	const tenureTooltip = ({ active, payload, label }: any) => {
		if (active && payload && payload.length) {
			const displayValue = payload[0].value || 0;
			return (
				<TooltipSurface>
					<p className='text-white/90'>{displayValue} {displayValue === 1 ? 'player' : 'players'}</p>
				</TooltipSurface>
			);
		}
		return null;
	};


	// Transform team comparison data for radar chart with per-category scaling
	const radarChartData = useMemo(() => {
		if (!teamComparisonData || teamComparisonData.length === 0) return [];

		// Get all stat categories
		const categories = ["Games", "Goals Scored", "Goals Conceded", "Distance (Miles)", "Wins", "Points per Game", "Clean Sheets", "Competitions", "Fantasy Points"];

		// Filter to only visible teams
		const visibleTeamData = teamComparisonData.filter(({ team }: any) => visibleTeams.has(team));
		// If no teams are visible, return empty data structure with categories so chart can still render
		if (visibleTeamData.length === 0) {
			return categories.map((category) => ({ category }));
		}

		// Find max values per category (only for visible teams)
		const maxValues: { [key: string]: number } = {};
		visibleTeamData.forEach(({ data }: any) => {
			if (data) {
				maxValues.Games = Math.max(maxValues.Games || 0, toNumber(data.gamesPlayed));
				maxValues["Goals Scored"] = Math.max(maxValues["Goals Scored"] || 0, toNumber(data.goalsScored));
				maxValues["Goals Conceded"] = Math.max(maxValues["Goals Conceded"] || 0, toNumber(data.goalsConceded));
				maxValues["Distance (Miles)"] = Math.max(maxValues["Distance (Miles)"] || 0, toNumber(data.totalDistance));
				maxValues.Wins = Math.max(maxValues.Wins || 0, toNumber(data.wins));
				maxValues["Points per Game"] = Math.max(maxValues["Points per Game"] || 0, toNumber(data.pointsPerGame));
				maxValues["Clean Sheets"] = Math.max(maxValues["Clean Sheets"] || 0, toNumber(data.cleanSheets));
				maxValues.Competitions = Math.max(maxValues.Competitions || 0, toNumber(data.numberOfCompetitions));
				maxValues["Fantasy Points"] = Math.max(maxValues["Fantasy Points"] || 0, toNumber(data.totalFantasyPoints));
			}
		});

		// Create data points for each category with per-category scaling
		return categories.map((category) => {
			const dataPoint: any = { category };
			visibleTeamData.forEach(({ team, data }: any) => {
				if (data) {
					let value = 0;
					switch (category) {
						case "Games":
							value = toNumber(data.gamesPlayed);
							break;
						case "Goals Scored":
							value = toNumber(data.goalsScored);
							break;
						case "Goals Conceded":
							value = toNumber(data.goalsConceded);
							break;
						case "Distance (Miles)":
							value = toNumber(data.totalDistance);
							break;
						case "Wins":
							value = toNumber(data.wins);
							break;
						case "Points per Game":
							value = toNumber(data.pointsPerGame);
							break;
						case "Clean Sheets":
							value = toNumber(data.cleanSheets);
							break;
						case "Competitions":
							value = toNumber(data.numberOfCompetitions);
							break;
						case "Fantasy Points":
							value = toNumber(data.totalFantasyPoints);
							break;
					}
					// Scale per category to 0-100 (each category has its own max)
					const max = maxValues[category] || 1;
					const teamKey = team.replace(" XI", "s");
					dataPoint[teamKey] = max > 0 ? (value / max) * 100 : 0;
				}
			});
			return dataPoint;
		});
	}, [teamComparisonData, visibleTeams]);

	// Transform player distribution data for sankey
	const sankeyData = useMemo(() => {
		if (!playerDistributionData || !playerDistributionData.distribution) return null;

		const distribution = playerDistributionData.distribution;
		const validTeams = ["1s", "2s", "3s", "4s", "5s", "6s", "7s", "8s"];

		// Filter distribution to only include valid teams
		const filteredDistribution = distribution.filter((item: any) => 
			validTeams.includes(item.team) && item.count > 0
		);

		if (filteredDistribution.length === 0) return null;

		// Create links first to calculate counts
		const links: any[] = [];
		filteredDistribution.forEach((item: any) => {
			if (item.count > 0 && validTeams.includes(item.team)) {
				links.push({
					source: "Players",
					target: item.team,
					value: item.count,
				});
			}
		});

		// Use total players count from teamData (same as Key Performance Stats)
		const totalPlayers = teamData ? toNumber(teamData.numberOfPlayers) : 0;

		// Create nodes with labels that include player counts
		const teamIds: string[] = filteredDistribution.map((item: any) => item.team);
		const nodes = teamIds.map((team: string) => {
			const playerCount = links.find(link => link.target === team)?.value || 0;
			return {
				id: team,
				label: team,
				playerCount: playerCount,
			};
		});

		// Add source node with player count
		nodes.unshift({ id: "Players", label: `Players (${totalPlayers})`, playerCount: totalPlayers });

		return { nodes, links, totalPlayers };
	}, [playerDistributionData, teamData]);

	// Transform player tenure data for histogram
	const tenureHistogramData = useMemo(() => {
		if (!playerTenureData || playerTenureData.length === 0) return [];

		// Create bins
		const bins: { [key: number]: number } = {};
		playerTenureData.forEach((tenure) => {
			bins[tenure] = (bins[tenure] || 0) + 1;
		});

		// Convert to array format
		const maxTenure = Math.max(...playerTenureData, 0);
		const histogram = [];
		for (let i = 1; i <= maxTenure; i++) {
			histogram.push({
				seasons: `${i} ${i === 1 ? "Season" : "Seasons"}`,
				players: bins[i] || 0,
			});
		}

		return histogram;
	}, [playerTenureData]);

	// Get position stat label
	const getPositionStatLabel = (statType: string): string => {
		switch (statType) {
			case "goals":
				return "Goals";
			case "assists":
				return "Assists";
			case "appearances":
				return "Appearances";
			case "cleanSheets":
				return "Clean Sheets";
			case "saves":
				return "Saves";
			case "yellowCards":
				return "Yellow Cards";
			case "redCards":
				return "Red Cards";
			case "penaltiesScored":
				return "Penalties Scored";
			case "fantasyPoints":
				return "Fantasy Points";
			case "minutes":
				return "Minutes";
			case "mom":
				return "Man of the Matches";
			default:
				return "Goals";
		}
	};

	return (
		<div className='h-full flex flex-col'>
			<div className='relative flex-shrink-0 p-2 md:p-4'>
				<div className='flex items-center justify-center mb-2 md:mb-4 relative'>
					<h2 className='page-title text-xl md:text-2xl font-bold text-dorkinians-yellow text-center'>{pageHeading}</h2>
				</div>
				{/* Desktop: sits top-right of the header instead of taking its own row (G3). */}
				<div className='flex justify-center mb-2 md:mb-4 lg:mb-0 lg:absolute lg:top-4 lg:right-4 lg:z-10'>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => {
							const next = !isDataTableMode;
							pour(next, () => setIsDataTableMode(next));
						}}
						className='house-btn underline'>
						{isDataTableMode ? "Switch to data visualisation" : "Switch to data table"}
					</Button>
				</div>
				<FilterPills playerFilters={playerFilters} filterData={filterData} currentStatsSubPage={currentStatsSubPage} />
			</div>

			{((isLoadingTeamData && !refreshing) || appConfig.forceSkeletonView) ? (
				<div data-testid="loading-skeleton" className={matchday ? "flex min-h-0 flex-1 flex-col" : undefined}>
					<Sketch as={<ClubStatsSketch />} old={<div className='flex-1 px-2 md:px-4 pb-4 min-h-0 overflow-y-auto space-y-4 md:space-y-0 player-stats-masonry'>
					<div className='md:break-inside-avoid md:mb-4'>
						<StatCardSkeleton />
					</div>
					<div className='md:break-inside-avoid md:mb-4'>
						<RadarChartSkeleton />
					</div>
					<div className='md:break-inside-avoid md:mb-4'>
						<TopPlayersTableSkeleton />
					</div>
					<div className='md:break-inside-avoid md:mb-4'>
						<ChartSkeleton />
					</div>
				</div>} />
				</div>
			) : !teamData ? (
				<div className='flex-1 flex items-center justify-center p-4'>
					<div className='text-center'>
						<p className='text-white text-sm md:text-base'>No team data available</p>
					</div>
				</div>
			) : (
				<div 
					aria-busy={refreshing || undefined}
					className={`flex-1 px-2 md:px-4 pb-4 min-h-0 overflow-y-auto overflow-x-hidden ${refreshing ? "mo-refreshing" : ""}`}
					style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
					{(() => {
						const chartContent = (
							<Reveal playKey='desk:club-stats' className='mo-arrive space-y-4 pb-4 md:space-y-0 player-stats-masonry'>
								{/* Key Performance Stats */}
								{!isDataTableMode && (
									<div id='club-key-performance-stats' className='md:break-inside-avoid md:mb-4'>
										<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
							<h3 className='section-title text-white font-semibold text-sm md:text-base mb-3'>Key Performance Stats</h3>
							<StatTiles playKey='club-kpi' peeks={teamPeeks(seasonalStats, teamData)} className='grid grid-cols-2 md:grid-cols-2 gap-2 md:gap-4'>
								<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
									<div className='flex-shrink-0'>
										<Image
											src={statIconSrc("Teammates-Icon", matchday)}
											alt='Players'
											width={40}
											height={40}
											className='w-8 h-8 md:w-10 md:h-10 object-contain'
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<div className='text-white/70 text-sm md:text-base mb-1'>Players</div>
										<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.numberOfPlayers).toLocaleString()} /></div>
									</div>
								</div>
								<div data-peek='Games' className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
									<div className='flex-shrink-0'>
										<Image
											src={statIconSrc("TeamAppearance-Icon", matchday)}
											alt='Games'
											width={40}
											height={40}
											className='w-8 h-8 md:w-10 md:h-10 object-contain'
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<div className='text-white/70 text-sm md:text-base mb-1'>Games</div>
										<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.gamesPlayed).toLocaleString()} /></div>
									</div>
								</div>
								<div data-peek='Wins' className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
									<div className='flex-shrink-0'>
										<Image
											src={statIconSrc("Win-Icon", matchday)}
											alt='Wins'
											width={40}
											height={40}
											className='w-8 h-8 md:w-10 md:h-10 object-contain'
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<div className='text-white/70 text-sm md:text-base mb-1'>Wins</div>
										<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.wins).toLocaleString()} /></div>
									</div>
								</div>
								<div data-peek='Goals' className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
									<div className='flex-shrink-0'>
										<Image
											src={statIconSrc("Goals-Icon", matchday)}
											alt='Goals'
											width={40}
											height={40}
											className='w-8 h-8 md:w-10 md:h-10 object-contain'
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<div className='text-white/70 text-sm md:text-base mb-1'>Goals</div>
										<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.goalsScored).toLocaleString()} /></div>
									</div>
								</div>
								<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
									<div className='flex-shrink-0'>
										<Image
											src={statIconSrc("Competition-Icon", matchday)}
											alt='Competitions'
											width={40}
											height={40}
											className='w-8 h-8 md:w-10 md:h-10 object-contain'
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<div className='text-white/70 text-sm md:text-base mb-1'>Competitions</div>
										<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.numberOfCompetitions).toLocaleString()} /></div>
									</div>
								</div>
								<div data-peek='Clean Sheets' className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
									<div className='flex-shrink-0'>
										<Image
											src={statIconSrc("CleanSheet-Icon", matchday)}
											alt='Clean Sheets'
											width={40}
											height={40}
											className='w-8 h-8 md:w-10 md:h-10 object-contain'
										/>
									</div>
									<div className='flex-1 min-w-0'>
										<div className='text-white/70 text-sm md:text-base mb-1'>Clean Sheets</div>
										<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.cleanSheets).toLocaleString()} /></div>
									</div>
								</div>
										</StatTiles>
									</div>
								</div>
								)}

								{/* Team Comparison Section */}
					{!isDataTableMode && (isLoadingTeamComparison && !(matchday && teamComparisonData.length > 0) ? (
						<Sketch as={<TeamCompareSketch />} old={<RadarChartSkeleton />} />
					) : teamComparisonData.length > 0 && (
						<div id='club-team-comparison' className='md:break-inside-avoid md:mb-4'>
							<Reveal playKey={`teams-spin:${teamComparisonData.length}:${teamData.gamesPlayed}`} length={4600} className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
								<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Team Comparison</h3>
								{/* Team visibility checkboxes */}
								<div className={matchday ? "mb-3 flex flex-wrap justify-center gap-2" : "mb-3 flex flex-wrap gap-3 justify-center bg-white/25 rounded-lg p-2"}>
									{teamComparisonData.map(({ team }, index) => {
										const teamColors = [
											"#f9ed32", // 1s - yellow
											"#3b82f6", // 2s - blue
											"#10b981", // 3s - green
											"#f59e0b", // 4s - orange
											"#ef4444", // 5s - red
											"#8b5cf6", // 6s - purple
											"#ec4899", // 7s - pink
											"#06b6d4", // 8s - cyan
										];
										const color = teamColors[index % teamColors.length];
										const isVisible = visibleTeams.has(team);
										return (
											<label key={team} className={`sc-radar-team flex items-center gap-2 cursor-pointer ${matchday ? "house-pill" : ""}`} style={step(index, { "--gap": `${Math.min(620, 2800 / teamComparisonData.length)}ms` })}>
												<input
													type='checkbox'
													checked={isVisible}
													onChange={(e) => {
														const newVisibleTeams = new Set(visibleTeams);
														if (e.target.checked) {
															newVisibleTeams.add(team);
														} else {
															newVisibleTeams.delete(team);
														}
														setVisibleTeams(newVisibleTeams);
													}}
													className='team-comparison-checkbox w-4 h-4 rounded'
													style={{ 
														borderColor: color,
														backgroundColor: isVisible ? color : 'transparent',
													}}
												/>
												<span className='text-white text-sm' style={matchday ? undefined : { color: color }}>
													{team}
												</span>
											</label>
										);
									})}
								</div>
								<div className='chart-container -my-2' style={{ touchAction: 'pan-y' }}>
									<ResponsiveContainer width='100%' height={300}>
										<RadarChart 
											data={radarChartData}
											margin={{ top: 0, right: 25, bottom: 0, left: 25 }}
										>
											<PolarGrid />
											<PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} />
											{teamComparisonData
												.filter(({ team }) => visibleTeams.has(team))
												.map(({ team }, index) => {
													const teamKey = team.replace(" XI", "s");
													const teamColors = [
														"#f9ed32", // 1s - yellow
														"#3b82f6", // 2s - blue
														"#10b981", // 3s - green
														"#f59e0b", // 4s - orange
														"#ef4444", // 5s - red
														"#8b5cf6", // 6s - purple
														"#ec4899", // 7s - pink
														"#06b6d4", // 8s - cyan
													];
													// Find original index for color consistency
													const originalIndex = teamComparisonData.findIndex((t: any) => t.team === team);
													return (
														<Radar
															key={team}
															{...(matchday ? { isAnimationActive: false, shape: <RadarShape entrance='spin' order={originalIndex} count={teamComparisonData.length} /> } : {})}
															name={teamKey}
															dataKey={teamKey}
															stroke={teamColors[originalIndex % teamColors.length]}
															fill={teamColors[originalIndex % teamColors.length]}
															fillOpacity={0.3}
														/>
													);
												})}
											<PolarAngleAxis 
												dataKey='category' 
												tick={(props: any) => {
													const { x, y, payload } = props;
													return (
														<g transform={`translate(${x},${y})`}>
															<text
																x={0}
																y={0}
																dy={16}
																textAnchor="middle"
																fill="#fff"
																fontSize={12}
																style={{ cursor: 'pointer' }}
																onClick={(e) => {
																	e.stopPropagation();
																	handleLabelClick(payload.value);
																}}
															>
																{payload.value}
															</text>
														</g>
													);
												}}
											/>
											<Tooltip 
												content={radarTooltip}
											/>
										</RadarChart>
									</ResponsiveContainer>
								</div>
							</Reveal>
						</div>
									))}

								{/* Seasonal Performance Section */}
								{!isDataTableMode && allSeasonsSelected && (
									<div id='club-seasonal-performance' className='md:break-inside-avoid md:mb-4'>
										<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
											<div className='flex items-center justify-between mb-2 gap-2'>
												<h3 className='section-title text-white font-semibold text-sm md:text-base flex-shrink-0'>Seasonal Performance</h3>
												<div className='flex-1 max-w-[45%]'>
													<Listbox
														value={seasonalSelectedStat}
														onChange={(v) => {
															setSeasonalSelectedStat(v);
															trackStatsStatSelected("club-stats", "club-seasonal-performance", v);
														}}>
														<div className='relative'>
															<Listbox.Button className='relative w-full cursor-default dark-dropdown py-2 pl-3 pr-8 text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-xs md:text-sm'>
																<span className='block truncate text-white'>
																	{statOptions.find(opt => opt.value === seasonalSelectedStat)?.label || seasonalSelectedStat}
																</span>
																<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
																	<ChevronUpDownIcon className='h-4 w-4 text-yellow-300' aria-hidden='true' />
																</span>
															</Listbox.Button>
															<Listbox.Options className='absolute z-[9999] mt-1 max-h-60 w-full overflow-auto dark-dropdown py-1 text-xs md:text-sm shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none'>
																{statOptions.map((option) => (
																	<Listbox.Option
																		key={option.value}
																		className={({ active }) =>
																			`relative cursor-default select-none dark-dropdown-option ${active ? "hover:bg-yellow-400/10 text-yellow-300" : "text-white"}`
																		}
																		value={option.value}>
																		{({ selected }) => (
																			<span className={`block truncate py-1 px-2 ${selected ? "font-medium" : "font-normal"}`}>
																				{option.label}
																			</span>
																		)}
																	</Listbox.Option>
																))}
															</Listbox.Options>
														</div>
													</Listbox>
												</div>
											</div>
											<div className='flex items-center justify-center gap-2 mb-2'>
												<input 
													type='checkbox' 
													checked={showTrend} 
													onChange={(e) => setShowTrend(e.target.checked)}
													className='w-4 h-4 accent-dorkinians-yellow cursor-pointer'
													id='show-trend-checkbox-club'
													style={{ accentColor: '#f9ed32' }}
												/>
												<label htmlFor='show-trend-checkbox-club' className='text-white text-xs md:text-sm cursor-pointer'>Show trend</label>
											</div>
											{((isLoadingSeasonalStats && !(matchday && seasonalStats.length > 0)) || appConfig.forceSkeletonView) ? (
												<Sketch as={<BarsArt />} old={<ChartSkeleton />} />
											) : seasonalChartData.length > 0 ? (
												<Reveal playKey='club-season-bars' className='chart-container' style={{ touchAction: 'pan-y' }}>
													<ResponsiveContainer width='100%' height={240}>
														<ComposedChart 
															data={seasonalChartData} 
															margin={{ top: matchday ? TAG_SPACE : 5, right: 5, left: -20, bottom: 5 }}
														>
															<CartesianGrid strokeDasharray='3 3' stroke='rgba(255, 255, 255, 0.1)' />
															<XAxis dataKey='name' stroke='#fff' fontSize={12} />
															<YAxis stroke='#fff' fontSize={12} domain={[0, 'auto']} allowDecimals={false} />
															<Tooltip content={customTooltip} />
															<Bar 
																dataKey='value' 
																fill='#f9ed32' 
																radius={[4, 4, 0, 0]} 
																opacity={0.9} 
																activeBar={{ fill: '#f9ed32', opacity: 1, stroke: 'none' }}
															{...seasonalSpringBars}
/>
															{showTrend && (
																<Line 
																	type='linear' 
																	dataKey='trendline' 
																	stroke='#ffffff' 
																	strokeWidth={2}
																	strokeDasharray='5 5'
																	dot={false}
																	activeDot={false}
																	isAnimationActive={false}
																	connectNulls={false}
																/>
															)}
														</ComposedChart>
													</ResponsiveContainer>
												</Reveal>
											) : (
												<div className='flex items-center justify-center h-64'>
													<p className='text-white text-sm'>No seasonal data available</p>
												</div>
											)}
										</div>
									</div>
								)}

								{/* Win/Draw/Loss Pie Chart */}
								{pieChartData.length > 0 && (() => {
									const wins = toNumber(teamData.wins || 0);
									const draws = toNumber(teamData.draws || 0);
									const losses = toNumber(teamData.losses || 0);
									const gamesPlayed = wins + draws + losses;
									const pointsPerGame = gamesPlayed > 0 ? ((3 * wins) + (1 * draws)) / gamesPlayed : 0;
									const pointsPerGameFormatted = Math.min(3, Math.max(0, pointsPerGame)).toFixed(1);
									
									return (
									<div id='club-match-results' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Match Results</h3>
										<p className='text-white text-sm mb-2 text-center'>Points per game: {pointsPerGameFormatted}</p>
										{matchday ? <ResultsRing data={pieChartData} playKey='club-results' /> : (
										<div className='chart-container -my-2' style={{ touchAction: 'pan-y' }}>
											<ResponsiveContainer width='100%' height={220}>
												<PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
													<Pie
														data={pieChartData}
														cx='50%'
														cy='50%'
														labelLine={false}
														label={({ cx, cy, midAngle, innerRadius, outerRadius, name, value }) => {
															const RADIAN = Math.PI / 180;
															const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
															const x = cx + radius * Math.cos(-midAngle * RADIAN);
															const y = cy + radius * Math.sin(-midAngle * RADIAN);
															
															return (
																<text
																	x={x}
																	y={y}
																	fill="#ffffff"
																	textAnchor={x > cx ? 'start' : 'end'}
																	dominantBaseline="central"
																	fontSize={14}
																	fontWeight='bold'
																>
																	{`${name}: ${value}`}
																</text>
															);
														}}
														outerRadius={90}
														fill='#8884d8'
														dataKey='value'
													>
													{pieChartData.map((entry, index) => (
														<Cell key={`cell-${index}`} fill={entry.color} />
													))}
												</Pie>
												<Tooltip content={customTooltip} />
												</PieChart>
											</ResponsiveContainer>
										</div>
										)}
							</div>
						);
								})()}

								{/* Game Details Section */}
								{isLoadingGameDetails && !(matchday && gameDetails) ? (
									<Sketch as={<ClubGamesSketch />} old={<GameDetailsTableSkeleton />} />
								) : gameDetails && (
									<div id='club-game-details' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<h3 className='section-title text-white font-semibold text-sm md:text-base mb-4'>Game Details</h3>
										
										{matchday ? (
											<>
												<HomeAwayMeet
													home={{ label: "Home", games: gameDetails.homeGames || 0, wins: gameDetails.homeWins || 0, color: "" }}
													away={{ label: "Away", games: gameDetails.awayGames || 0, wins: gameDetails.awayWins || 0, color: "" }}
													types={[
														{ label: "League", games: gameDetails.leagueGames || 0, wins: gameDetails.leagueWins || 0, color: "#5b9dff" },
														{ label: "Cup", games: gameDetails.cupGames || 0, wins: gameDetails.cupWins || 0, color: "#b98bff" },
														{ label: "Friendly", games: gameDetails.friendlyGames || 0, wins: gameDetails.friendlyWins || 0, color: "#48c95f" },
													]}
												/>
												<Trio
													playKey='club-game-details'
													totals={[
														{ label: "Opponents", value: gameDetails.uniqueOpponents || 0 },
														{ label: "Competitions", value: gameDetails.uniqueCompetitions || 0 },
													]}
												/>
											</>
										) : (
											<>
										{/* CompType Table */}
										<div className='mb-6'>
											<table className='w-full text-white text-sm'>
												<thead>
													<tr className='border-b border-white/20'>
														<th className='text-left py-2 px-2'>Type</th>
														<th className='text-right py-2 px-2'>Count</th>
														<th className='text-right py-2 px-2'>% Won</th>
													</tr>
												</thead>
												<tbody>
													{(gameDetails.leagueGames || 0) > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>
																<span className='px-2 py-1 rounded text-xs font-medium mr-2 bg-blue-600/30 text-blue-300'>League</span>
															</td>
															<td className='text-right py-2 px-2 font-mono'>{gameDetails.leagueGames || 0}</td>
															<td className='text-right py-2 px-2 font-mono'>
																{gameDetails.leagueGames > 0 
																	? ((gameDetails.leagueWins || 0) / gameDetails.leagueGames * 100).toFixed(1) + '%'
																	: '0.0%'}
															</td>
														</tr>
													)}
													{(gameDetails.cupGames || 0) > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>
																<span className='px-2 py-1 rounded text-xs font-medium mr-2 bg-purple-600/30 text-purple-300'>Cup</span>
															</td>
															<td className='text-right py-2 px-2 font-mono'>{gameDetails.cupGames || 0}</td>
															<td className='text-right py-2 px-2 font-mono'>
																{gameDetails.cupGames > 0 
																	? ((gameDetails.cupWins || 0) / gameDetails.cupGames * 100).toFixed(1) + '%'
																	: '0.0%'}
															</td>
														</tr>
													)}
													{(gameDetails.friendlyGames || 0) > 0 && (
														<tr>
															<td className='py-2 px-2'>
																<span className='px-2 py-1 rounded text-xs font-medium mr-2 bg-green-600/30 text-green-300'>Friendly</span>
															</td>
															<td className='text-right py-2 px-2 font-mono'>{gameDetails.friendlyGames || 0}</td>
															<td className='text-right py-2 px-2 font-mono'>
																{gameDetails.friendlyGames > 0 
																	? ((gameDetails.friendlyWins || 0) / gameDetails.friendlyGames * 100).toFixed(1) + '%'
																	: '0.0%'}
															</td>
														</tr>
													)}
												</tbody>
											</table>
										</div>

										{/* Home/Away Table */}
										<div className='mb-6'>
											<table className='w-full text-white text-sm'>
												<thead>
													<tr className='border-b border-white/20'>
														<th className='text-left py-2 px-2'>Location</th>
														<th className='text-right py-2 px-2'>Count</th>
														<th className='text-right py-2 px-2'>% Won</th>
													</tr>
												</thead>
												<tbody>
													{(gameDetails.homeGames || 0) > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>
																<span className='px-2 py-1 rounded text-xs font-medium mr-2 bg-dorkinians-yellow/20 text-dorkinians-yellow'>Home</span>
															</td>
															<td className='text-right py-2 px-2 font-mono'>{gameDetails.homeGames || 0}</td>
															<td className='text-right py-2 px-2 font-mono'>
																{gameDetails.homeGames > 0 
																	? ((gameDetails.homeWins || 0) / gameDetails.homeGames * 100).toFixed(1) + '%'
																	: '0.0%'}
															</td>
														</tr>
													)}
													{(gameDetails.awayGames || 0) > 0 && (
														<tr>
															<td className='py-2 px-2'>
																<span className='px-2 py-1 rounded text-xs font-medium mr-2 bg-gray-700 text-gray-300'>Away</span>
															</td>
															<td className='text-right py-2 px-2 font-mono'>{gameDetails.awayGames || 0}</td>
															<td className='text-right py-2 px-2 font-mono'>
																{gameDetails.awayGames > 0 
																	? ((gameDetails.awayWins || 0) / gameDetails.awayGames * 100).toFixed(1) + '%'
																	: '0.0%'}
															</td>
														</tr>
													)}
												</tbody>
											</table>
										</div>

										{/* Unique Counts */}
										<div className='space-y-2'>
											<p className='text-white text-sm'>
												<span className='text-white'>Opposition played against: </span>
												<span className='font-mono font-bold'>{gameDetails.uniqueOpponents || 0}</span>
											</p>
											<p className='text-white text-sm'>
												<span className='text-white'>Competitions competed in: </span>
												<span className='font-mono font-bold'>{gameDetails.uniqueCompetitions || 0}</span>
											</p>
										</div>
											</>
										)}
									</div>
								)}

								{/* Goals Scored vs Conceded Waterfall Chart */}
								{(toNumber(teamData.goalsScored) > 0 || toNumber(teamData.goalsConceded) > 0) && (
									<div id='club-goals-scored-conceded' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Goals Scored vs Conceded</h3>
										{matchday ? (
											<GoalsTug
												scored={toNumber(teamData.goalsScored)}
												conceded={toNumber(teamData.goalsConceded)}
												perGameFor={goalsData[0]?.perGame ?? "0.00"}
												perGameAgainst={goalsData[1]?.perGame ?? "0.00"}
												playKey={`club-goals:${teamData.goalsScored}:${teamData.goalsConceded}`}
											/>
										) : (
										<div className='chart-container' style={{ touchAction: 'pan-y' }}>
											<ResponsiveContainer width='100%' height={300}>
												<ComposedChart data={goalsData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
													<CartesianGrid strokeDasharray='3 3' stroke='rgba(255, 255, 255, 0.1)' />
													<XAxis dataKey='name' stroke='#fff' fontSize={12} />
													<YAxis stroke='#fff' fontSize={12} />
													<Tooltip content={customTooltip} />
													<Bar dataKey='value' radius={[4, 4, 0, 0]} opacity={0.8} activeBar={{ opacity: 0.5 }}>
														{goalsData.map((entry, index) => (
															<Cell key={`cell-${index}`} fill={entry.fill} />
														))}
													<LabelList 
														dataKey="value"
														position="inside"
														content={(props: any) => {
															const { x, y, width, height, name, index, value } = props;
															if (value === undefined || value === null || height <= 0) return null;
															// Access perGame from the data entry using index or name
															const dataEntry = typeof index === 'number' && index >= 0 ? goalsData[index] : goalsData.find((e: any) => e.name === name);
															const perGame = dataEntry?.perGame || "0.00";
															// Calculate center position accounting for two-line layout
															const lineHeight = 14;
															const centerY = y + height / 2;
															const startY = centerY - lineHeight / 2;
															return (
																<g>
																	<text
																		x={x + width / 2}
																		y={startY}
																		fill="#ffffff"
																		fontSize={12}
																		fontWeight="bold"
																		textAnchor="middle"
																		dominantBaseline="middle"
																		style={{ pointerEvents: 'none', userSelect: 'none' }}
																	>
																		{value}
																	</text>
																	<text
																		x={x + width / 2}
																		y={startY + lineHeight}
																		fill="#ffffff"
																		fontSize={11}
																		fontWeight="normal"
																		textAnchor="middle"
																		dominantBaseline="middle"
																		style={{ pointerEvents: 'none', userSelect: 'none' }}
																	>
																		{perGame} per game
																	</text>
																</g>
															);
														}}
													/>
													</Bar>
												</ComposedChart>
											</ResponsiveContainer>
										</div>
										)}
									</div>
								)}

								{/* Home vs Away Performance Dual Gauge */}
								{(toNumber(teamData.homeGames) > 0 || toNumber(teamData.awayGames) > 0) && (
									<div id='club-home-away-performance' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Home vs Away Performance</h3>
										<HomeAwayGauge 
											homeWinPercentage={toNumber(teamData.homeWinPercentage)} 
											awayWinPercentage={toNumber(teamData.awayWinPercentage)} 
										/>
									</div>
								)}

								{/* Big Club Numbers Section */}
								{teamData && (
									<div id='club-big-club-numbers' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<h3 className='section-title text-white font-semibold text-sm md:text-base mb-3'>Big Club Numbers</h3>
										<TitleCards cards={bigNumberCards} playKey='club-big-numbers'>
										<div className='grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-4'>
											{teamData.totalMinutes && toNumber(teamData.totalMinutes) > 0 && (
												<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
													<div className='flex-shrink-0'>
														<Image
															src={statIconSrc("Minutes-Icon", matchday)}
															alt='Total Minutes'
															width={40}
															height={40}
															className='w-8 h-8 md:w-10 md:h-10 object-contain'
														/>
													</div>
													<div className='flex-1 min-w-0'>
														<div className='text-white/70 text-sm md:text-base mb-1'>Total Minutes Played</div>
														<div className='text-white font-bold text-xl md:text-2xl'>
															{(toNumber(teamData.totalMinutes) / 525600).toFixed(2)} years
														</div>
														<div className='text-white/60 text-xs mt-1'>
															{toNumber(teamData.totalMinutes).toLocaleString()} minutes
														</div>
													</div>
												</div>
											)}
											{teamData.totalDistance && toNumber(teamData.totalDistance) > 0 && (
												<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
													<div className='flex-shrink-0'>
														<Image
															src={statIconSrc("DistanceTravelled-Icon", matchday)}
															alt='Total Distance'
															width={40}
															height={40}
															className='w-8 h-8 md:w-10 md:h-10 object-contain'
														/>
													</div>
													<div className='flex-1 min-w-0'>
														<div className='text-white/70 text-sm md:text-base mb-1'>Distance Travelled</div>
														<div className='text-white font-bold text-xl md:text-2xl'>
															{(toNumber(teamData.totalDistance) / 238900).toFixed(2)}x to the moon
														</div>
														<div className='text-white/60 text-xs mt-1'>
															{Math.round(toNumber(teamData.totalDistance)).toLocaleString()} miles
														</div>
													</div>
												</div>
											)}
											{(teamData.totalYellowCards || teamData.totalRedCards) && 
												(toNumber(teamData.totalYellowCards || 0) > 0 || toNumber(teamData.totalRedCards || 0) > 0) && (
												<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
													<div className='flex-shrink-0'>
														<Image
															src={statIconSrc("RedCard-Icon", matchday)}
															alt='Total Cards Cost'
															width={40}
															height={40}
															className='w-8 h-8 md:w-10 md:h-10 object-contain'
														/>
													</div>
													<div className='flex-1 min-w-0'>
														<div className='text-white/70 text-sm md:text-base mb-1'>Total Cards Cost</div>
														<div className='text-white font-bold text-xl md:text-2xl'>
															£
															{calculateCardFineTotal(
																toNumber(teamData.totalYellowCards || 0),
																toNumber(teamData.totalRedCards || 0),
															).toLocaleString()}
														</div>
														<div className='text-white/60 text-xs mt-1'>
															Yellow + Red cards combined
														</div>
													</div>
												</div>
											)}
										</div>
										</TitleCards>
									</div>
								)}

								{/* Other Club Stats KPI Cards */}
								{toNumber(teamData.gamesPlayed) > 0 && (
									<div id='club-other-club-stats' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<h3 className='section-title text-white font-semibold text-sm md:text-base mb-3'>Other Club Stats</h3>
										<StatTiles playKey='club-more' className='grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-4'>
											<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
												<div className='flex-shrink-0'>
													<Image
														src={statIconSrc("TeamAppearance-Icon", matchday)}
														alt='Games'
														width={40}
														height={40}
														className='w-8 h-8 md:w-10 md:h-10 object-contain'
													/>
												</div>
												<div className='flex-1 min-w-0'>
													<div className='text-white/70 text-sm md:text-base mb-1'>Games</div>
													<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.gamesPlayed).toLocaleString()} /></div>
												</div>
											</div>
											<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
												<div className='flex-shrink-0'>
													<Image
														src={statIconSrc("CleanSheet-Icon", matchday)}
														alt='Clean Sheets'
														width={40}
														height={40}
														className='w-8 h-8 md:w-10 md:h-10 object-contain'
													/>
												</div>
												<div className='flex-1 min-w-0'>
													<div className='text-white/70 text-sm md:text-base mb-1'>Clean Sheets</div>
													<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.cleanSheets).toLocaleString()} /></div>
												</div>
											</div>
											<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
												<div className='flex-shrink-0'>
													<Image
														src={statIconSrc("PointsPerGame-Icon", matchday)}
														alt='Points/Game'
														width={40}
														height={40}
														className='w-8 h-8 md:w-10 md:h-10 object-contain'
													/>
												</div>
												<div className='flex-1 min-w-0'>
													<div className='text-white/70 text-sm md:text-base mb-1'>Points/Game</div>
													<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.pointsPerGame).toFixed(2)} /></div>
												</div>
											</div>
											<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
												<div className='flex-shrink-0'>
													<Image
														src={statIconSrc("GoalsPerAppearance-Icon", matchday)}
														alt='Goals / Game'
														width={40}
														height={40}
														className='w-8 h-8 md:w-10 md:h-10 object-contain'
													/>
												</div>
												<div className='flex-1 min-w-0'>
													<div className='text-white/70 text-sm md:text-base mb-1'>Goals / Game</div>
													<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.goalsPerGame).toFixed(2)} /></div>
												</div>
											</div>
											<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
												<div className='flex-shrink-0'>
													<Image
														src={statIconSrc("ConcededPerAppearance-Icon", matchday)}
														alt='Conceded / Game'
														width={40}
														height={40}
														className='w-8 h-8 md:w-10 md:h-10 object-contain'
													/>
												</div>
												<div className='flex-1 min-w-0'>
													<div className='text-white/70 text-sm md:text-base mb-1'>Conceded / Game</div>
													<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.goalsConcededPerGame).toFixed(2)} /></div>
												</div>
											</div>
											<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
												<div className='flex-shrink-0'>
													<Image
														src={statIconSrc("PercentageGamesWon-Icon", matchday)}
														alt='Win %'
														width={40}
														height={40}
														className='w-8 h-8 md:w-10 md:h-10 object-contain'
													/>
												</div>
												<div className='flex-1 min-w-0'>
													<div className='text-white/70 text-sm md:text-base mb-1'>Win %</div>
													<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={`${Math.round(toNumber(teamData.winPercentage))}%`} /></div>
												</div>
											</div>
											<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
												<div className='flex-shrink-0'>
													<Image
														src={statIconSrc("GoalDifference-Icon", matchday)}
														alt='Goal Difference'
														width={40}
														height={40}
														className='w-8 h-8 md:w-10 md:h-10 object-contain'
													/>
												</div>
												<div className='flex-1 min-w-0'>
													<div className='text-white/70 text-sm md:text-base mb-1'>Goal Diff</div>
													<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={toNumber(teamData.goalDifference).toLocaleString()} /></div>
												</div>
											</div>
											{teamData.totalFantasyPoints && toNumber(teamData.totalFantasyPoints) > 0 && (
												<div className='bg-white/5 rounded-lg p-2 md:p-3 flex items-center gap-3 md:gap-4'>
													<div className='flex-shrink-0'>
														<Image
															src={statIconSrc("FantasyPoints-Icon", matchday)}
															alt='Fantasy Points'
															width={40}
															height={40}
															className='w-8 h-8 md:w-10 md:h-10 object-contain'
														/>
													</div>
													<div className='flex-1 min-w-0'>
														<div className='text-white/70 text-sm md:text-base mb-1'>Fantasy Points</div>
														<div className='text-white font-bold text-xl md:text-2xl'><RollingNumber value={Math.round(toNumber(teamData.totalFantasyPoints)).toLocaleString()} /></div>
													</div>
												</div>
											)}
										</StatTiles>
									</div>
								)}

								{/* Top Players Table */}
								{!isDataTableMode && (
								<div id='club-top-players' className='flex-shrink-0 md:break-inside-avoid md:mb-4'>
									<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
										<div className='flex items-center justify-between mb-2 gap-2'>
											<h3 className='section-title text-white font-semibold text-sm md:text-base flex-shrink-0' data-testid="club-top-players-heading">Top 5</h3>
											<div className='flex-1 max-w-[45%]'>
												<Listbox value={selectedStatType} onChange={handleStatTypeSelect}>
													<div className='relative'>
														<Listbox.Button className='relative w-full cursor-default dark-dropdown py-2 pl-3 pr-8 text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-xs md:text-sm'>
															<span className='block truncate text-white'>
																{getStatTypeLabel(selectedStatType)}
															</span>
															<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
																<ChevronUpDownIcon className='h-4 w-4 text-yellow-300' aria-hidden='true' />
															</span>
														</Listbox.Button>
														<Listbox.Options className='absolute z-[9999] mt-1 max-h-60 w-full overflow-auto dark-dropdown py-1 text-xs md:text-sm shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none'>
															{([
																"appearances",
																"minutes",
																"mom",
																"goals",
																"assists",
																"goalInvolvements",
																"fantasyPoints",
																"cleanSheets",
																"saves",
																"yellowCards",
																"redCards",
																"penaltiesScored",
																"penaltiesSaved",
																"penaltiesConceded",
																"penaltiesMissed",
																"conceded",
																"ownGoals",
																"distance",
															] as StatType[]).map((statType) => (
																<Listbox.Option
																	key={statType}
																	className={({ active }) =>
																		`relative cursor-default select-none dark-dropdown-option ${active ? "hover:bg-yellow-400/10 text-yellow-300" : "text-white"}`
																	}
																	value={statType}>
																	{({ selected }) => (
																		<span className={`block truncate py-1 px-2 ${selected ? "font-medium" : "font-normal"}`}>
																			{getStatTypeLabel(statType)}
																		</span>
																	)}
																</Listbox.Option>
															))}
														</Listbox.Options>
													</div>
												</Listbox>
											</div>
										</div>
										{isLoadingTopPlayers && !(matchday && topPlayers.length > 0) ? (
											<Sketch as={<TopFiveRows />} old={<TopPlayersTableSkeleton />} />
										) : topPlayers.length > 0 ? (
											<>
												<TopPlayersShuffle
													playKey={"club"}
													loading={isLoadingTopPlayers}
													skeleton={<Sketch as={<TopFiveRows />} old={<TopPlayersTableSkeleton />} />}
													players={topPlayers}
													statType={selectedStatType}
													highlightPlayerName={selectedPlayer}
												/>
												{featureFlags.statsTopPlayersShowAll && (
													<button
														type='button'
														className='house-btn mt-3 w-full text-center text-white underline text-sm hover:text-white/80 min-h-[44px]'
														onClick={() => setIsTopPlayersModalOpen(true)}>
														Show all
													</button>
												)}
											</>
										) : (
											<div className='p-4'>
												<p className='text-white text-xs md:text-sm text-center'>No players found</p>
											</div>
										)}
									</div>
								</div>
								)}

								{featureFlags.statsTopPlayersShowAll && playerFilters && (
									<TopPlayersModal
										isOpen={isTopPlayersModalOpen}
										onClose={() => setIsTopPlayersModalOpen(false)}
										statType={selectedStatType}
										filters={playerFilters}
										contextLabel='Club Stats'
										highlightPlayerName={selectedPlayer}
										pageSource='club-stats'
										getCachedPageData={getCachedPageData}
										setCachedPageData={setCachedPageData}
									/>
								)}

								{/* Player Distribution Section */}
								{!isDataTableMode && (isLoadingPlayerDistribution && !(matchday && playerDistributionData) ? (
									<div id='club-player-distribution' className='md:mb-4 md:break-inside-avoid'>
										<Sketch as={<StreamSketch />} old={<SankeyChartSkeleton />} />
									</div>
								) : sankeyData && sankeyData.nodes.length > 1 && sankeyData.links.length > 0 && (() => {
									// Validate that all links reference existing nodes
									const nodeIds = new Set(sankeyData.nodes.map((n: any) => n.id));
									const validLinks = sankeyData.links.filter((link: any) => 
										nodeIds.has(link.source) && nodeIds.has(link.target)
									);
									
									if (validLinks.length === 0) return null;
									
									// Custom label layer component that shows player count for team nodes
									const CustomLabelLayer = ({ nodes, links: nivoLinks }: any) => {
										return (
											<g>
												{nodes.map((node: any) => {
													const nodeX = (node.x0 + node.x1) / 2;
													const nodeY = node.y0;
													const nodeHeight = node.y1 - node.y0;
													
													if (node.id === "Players") {
														// Look up original node from sankeyData to get label with count
														const originalNode = sankeyData.nodes.find((n: any) => n.id === "Players");
														const labelText = originalNode?.label || node.label || "Players";
														
														// For Players node, show horizontal label at the top
														return (
															<g key={node.id}>
																<text
																	x={nodeX}
																	y={nodeY - 10}
																	textAnchor="middle"
																	dominantBaseline="middle"
																	fill="#fff"
																	fontSize={12}
																	fontWeight="bold"
																>
																	{labelText}
																</text>
															</g>
														);
													}
													// For team nodes, show label and player count below
													// Find the link that targets this node to get the correct count
													// First try to get from node's playerCount property (set in sankeyData)
													// Then try from validLinks (original data)
													// Finally try from Nivo's processed links
													let playerCount = node.playerCount;
													if (!playerCount) {
														// Try from original validLinks first (most reliable)
														const originalLink = validLinks.find((l: any) => l.target === node.id);
														if (originalLink) {
															playerCount = originalLink.value;
														} else {
															// Fall back to Nivo's processed links
															const matchingLink = nivoLinks.find((link: any) => {
																const targetId = typeof link.target === 'object' ? (link.target.id ?? link.target) : link.target;
																return targetId === node.id;
															});
															playerCount = matchingLink?.data?.value ?? matchingLink?.value ?? matchingLink?.thickness ?? 0;
														}
													}
													return (
														<g key={node.id}>
															<text
																x={nodeX}
																y={nodeY + nodeHeight + 25}
																textAnchor="middle"
																dominantBaseline="middle"
																fill="#fff"
																fontSize={12}
																fontWeight="bold"
															>
																{node.label}
															</text>
															<text
																x={nodeX}
																y={nodeY + nodeHeight + 40}
																textAnchor="middle"
																dominantBaseline="middle"
																fill="#fff"
																fontSize={11}
															>
																{playerCount}
															</text>
														</g>
													);
												})}
											</g>
										);
									};
									
						return (
						<div id='club-player-distribution' className='md:break-inside-avoid md:mb-4'>
										<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
											<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Player Distribution</h3>
											<LazyWhenVisible
												rootMargin="120px"
												className="chart-container min-h-[320px]"
												fallback={<Sketch as={<StreamArt />} old={<SankeyChartSkeleton noContainer />} />}
											>
												<Reveal playKey='club-stream' length={3400} className="h-[320px]" style={{ touchAction: 'pan-y' }}>
													<ResponsiveSankey
														data={{ nodes: sankeyData.nodes, links: validLinks }}
														margin={{ top: 40, right: 20, bottom: 60, left: 20 }}
														layout="vertical"
														align="justify"
														colors={{ scheme: 'set3' }}
														nodeOpacity={0.8}
														nodeThickness={18}
														nodeSpacing={24}
														nodeBorderWidth={0}
														nodeBorderColor={{ from: 'color', modifiers: [['darker', 0.8]] }}
														linkOpacity={0.4}
														linkHoverOthersOpacity={0.1}
														enableLinkGradient={true}
														labelPosition="outside"
														labelOrientation="horizontal"
														labelPadding={8}
														labelTextColor={{ from: 'color', modifiers: [['darker', 1]] }}
														nodeTooltip={() => null}
														linkTooltip={() => null}
														isInteractive={false}
														legends={[]}
														layers={["links", SankeyStream as any, "nodes", CustomLabelLayer as any]}
														theme={{
															text: { fill: '#fff', fontSize: 12 },
														}}
													/>
												</Reveal>
											</LazyWhenVisible>
										</div>
									</div>
									);
								})())}

								{/* Player Tenure Section */}
								{!isDataTableMode && (isLoadingPlayerTenure && !(matchday && playerTenureData.length > 0) ? (
									<div id='club-player-tenure' className='md:break-inside-avoid md:mb-4'>
										<Sketch as={<TenureSketch />} old={<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
											<Skeleton height={20} width="40%" className="mb-2" />
											<ChartSkeleton />
										</div>} />
									</div>
					) : tenureHistogramData.length > 0 && (
						<div id='club-player-tenure' className='md:break-inside-avoid md:mb-4'>
										<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
											<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Player Tenure</h3>
											{matchday ? (
												<TenureSteps bars={tenureHistogramData.map((b) => b.players)} mine={(selectedPlayer && tenureByPlayer[selectedPlayer]) || null} name={selectedPlayer || ""} />
											) : (
												<>
											<div className='chart-container' style={{ touchAction: 'pan-y' }}>
												<ResponsiveContainer width='100%' height={300}>
													<BarChart data={tenureHistogramData} layout="vertical" margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
														<CartesianGrid strokeDasharray='3 3' stroke='rgba(255, 255, 255, 0.1)' />
														<XAxis type="number" stroke='#fff' fontSize={12} />
														<YAxis type="category" dataKey='seasons' stroke='#fff' fontSize={12} width={120} />
														<Tooltip content={tenureTooltip} />
														<Bar dataKey='players' fill='#f9ed32' radius={[0, 4, 4, 0]} opacity={0.8} activeBar={{ opacity: 0.5 }} />
													</BarChart>
												</ResponsiveContainer>
											</div>
												</>
											)}
										</div>
									</div>
								))}

								{/* Stats Distribution Section */}
								{!isDataTableMode && (
								<div id='club-stats-distribution' className='md:break-inside-avoid md:mb-4'>
									<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
										<div className='flex items-center justify-between mb-2 gap-2'>
											<h3 className='section-title text-white font-semibold text-sm md:text-base flex-shrink-0'>Stats Distribution</h3>
											<div className='flex-1 max-w-[45%]'>
												<Listbox
													value={selectedPositionStat}
													onChange={(v) => {
														setSelectedPositionStat(v);
														trackStatsStatSelected("club-stats", "club-stats-distribution", v);
													}}>
													<div className='relative'>
														<Listbox.Button className='relative w-full cursor-default dark-dropdown py-2 pl-3 pr-8 text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-xs md:text-sm'>
															<span className='block truncate text-white'>
																{getPositionStatLabel(selectedPositionStat)}
															</span>
															<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
																<ChevronUpDownIcon className='h-4 w-4 text-yellow-300' aria-hidden='true' />
															</span>
														</Listbox.Button>
														<Listbox.Options className='absolute z-[9999] mt-1 max-h-60 w-full overflow-auto dark-dropdown py-1 text-xs md:text-sm shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none'>
															{["goals", "assists", "appearances", "cleanSheets", "saves", "yellowCards", "redCards", "penaltiesScored", "fantasyPoints", "minutes", "mom"].map((statType) => (
																<Listbox.Option
																	key={statType}
																	className={({ active }) =>
																		`relative cursor-default select-none dark-dropdown-option ${active ? "hover:bg-yellow-400/10 text-yellow-300" : "text-white"}`
																	}
																	value={statType}>
																	{({ selected }) => (
																		<span className={`block truncate py-1 px-2 ${selected ? "font-medium" : "font-normal"}`}>
																			{getPositionStatLabel(statType)}
																		</span>
																	)}
																</Listbox.Option>
															))}
														</Listbox.Options>
													</div>
												</Listbox>
											</div>
										</div>
										{isLoadingPositionStats && !(matchday && positionStatsData.length > 0) ? (
											<Sketch as={<PositionsArt />} old={<ChartSkeleton />} />
										) : matchday && positionStatsData.length > 0 ? (
											<PitchZones stats={positionStatsData} />
										) : positionStatsData.length > 0 ? (
											<Reveal playKey='club-distribution-bars' className='chart-container' style={{ touchAction: 'pan-y' }}>
												<ResponsiveContainer width='100%' height={300}>
													<BarChart data={positionStatsData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
														<CartesianGrid strokeDasharray='3 3' stroke='rgba(255, 255, 255, 0.1)' />
														<XAxis dataKey='position' stroke='#fff' fontSize={12} />
														<YAxis 
															stroke='#fff' 
															fontSize={12} 
															tickFormatter={(value) => value.toLocaleString('en-US')}
														/>
														<Tooltip content={statsDistributionTooltip} />
														<Bar dataKey='value' fill='#22c55e' radius={[4, 4, 0, 0]} opacity={0.8} activeBar={{ opacity: 0.5 }} {...distributionSpringBars} />
													</BarChart>
												</ResponsiveContainer>
											</Reveal>
										) : (
											<div className='chart-container flex items-center justify-center' style={{ touchAction: 'pan-y', height: '300px' }}>
												<p className='text-white text-sm'>No data available</p>
											</div>
										)}
									</div>
								</div>
								)}

								{/* Top Club Partnerships */}
								{featureFlags.clubStatsTopPartnerships && (
									isLoadingClubPartnerships && !(matchday && clubPartnerships.length > 0) ? (
										<Sketch as={<PairsSketch />} old={<div id='club-top-partnerships' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
											<Skeleton height={20} width='45%' className='mb-2' />
											<Skeleton height={14} width='80%' className='mb-3' />
											<div className='space-y-2'>
												{[...Array(5)].map((_, i) => (
													<div key={i} className='flex justify-between gap-2 bg-white/5 rounded-md px-3 py-2'>
														<Skeleton height={14} width='55%' />
														<Skeleton height={14} width='25%' />
													</div>
												))}
											</div>
										</div>} />
									) : (
										<div id='club-top-partnerships' className='relative z-30 bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
											<div className='flex flex-wrap items-center justify-between gap-2 mb-2'>
												<div className='flex items-center gap-2 min-w-0'>
													<h3 className='section-title text-white font-semibold text-sm md:text-base'>Top Partnerships</h3>
													<InfoDot width='w-[min(100vw-2rem,22rem)]'>
														Top 10 player pairs by win rate (or most shared games) in the current filters. Both players must have appeared
														together in at least five fixtures.
													</InfoDot>
												</div>
												{clubPartnershipsDisplay.length > 0 ? (
													<div className='house-seg inline-flex flex-wrap justify-end rounded-md overflow-hidden border border-white/20 shrink-0 max-w-full'>
														<button
															type='button'
															onClick={() => {
																setClubPartnershipSortMode("bestWinRate");
																setClubPairsPlay(nextReplay());
															}}
															className={`px-2 py-1 text-[10px] md:text-xs whitespace-nowrap ${clubPartnershipSortMode === "bestWinRate" ? "bg-dorkinians-yellow text-black font-semibold" : "bg-transparent text-white"}`}>
															Best win rate
														</button>
														<button
															type='button'
															onClick={() => {
																setClubPartnershipSortMode("mostGames");
																setClubPairsPlay(nextReplay());
															}}
															className={`px-2 py-1 text-[10px] md:text-xs whitespace-nowrap border-l border-white/20 ${clubPartnershipSortMode === "mostGames" ? "bg-dorkinians-yellow text-black font-semibold" : "bg-transparent text-white"}`}>
															Most games
														</button>
													</div>
												) : null}
											</div>
											{clubPartnershipsDisplay.length === 0 ? (
												<p className='text-white/60 text-xs'>
													No partnerships with at least five shared games for the current filters.
												</p>
											) : matchday ? (
												<PairsLink
													pairs={clubPartnershipsDisplay}
													playKey={`${clubPartnershipSortMode}:${clubPairsPlay}`}
													measure={clubPartnershipSortMode}
													onPick={(name) => {
														selectPlayer(name, "picker");
														setMainPage("stats");
														setStatsSubPage("player-stats");
													}}
												/>
											) : (
												<ul className='space-y-2'>
													{clubPartnershipsDisplay.map((p, index) => (
														<li
															key={`${p.player1}|${p.player2}`}
															className='flex flex-wrap items-baseline justify-between gap-2 bg-white/5 rounded-md px-3 py-2 md:py-1'>
															<div className='min-w-0 flex items-baseline gap-1.5 flex-wrap'>
																<span className='text-white/50 tabular-nums shrink-0 text-xs md:text-sm'>{index + 1}.</span>
																<button
																	type='button'
																	onClick={() => {
																		selectPlayer(p.player1, "picker");
																		setMainPage("stats");
																		setStatsSubPage("player-stats");
																	}}
																	className='text-[#E8C547] text-xs md:text-sm font-medium hover:underline text-left truncate'>
																	{p.player1}
																</button>
																<span className='text-white/50 text-xs md:text-sm'>&</span>
																<button
																	type='button'
																	onClick={() => {
																		selectPlayer(p.player2, "picker");
																		setMainPage("stats");
																		setStatsSubPage("player-stats");
																	}}
																	className='text-[#E8C547] text-xs md:text-sm font-medium hover:underline text-left truncate'>
																	{p.player2}
																</button>
															</div>
															<p className='text-white text-xs md:text-sm font-semibold tabular-nums shrink-0'>
																{Math.round(p.winRate * 10) / 10}% · {Math.round(p.matches)} games
															</p>
														</li>
													))}
												</ul>
											)}
										</div>
									)
								)}

								{/* Unique Player Stats Section */}
								{isLoadingUniqueStats && !(matchday && uniquePlayerStats) ? (
									<Sketch as={<PeopleSketch />} old={<div id='club-unique-player-stats' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<Skeleton height={20} width="40%" className="mb-2" />
										<Skeleton height={16} width="60%" className="mb-3" />
										<div className='overflow-x-auto'>
											<table className='w-full text-white text-sm'>
												<thead>
													<tr className='border-b border-white/20'>
														<th className='text-left py-2 px-2'><Skeleton height={16} width={80} /></th>
														<th className='text-right py-2 px-2'><Skeleton height={16} width={100} className="ml-auto" /></th>
													</tr>
												</thead>
												<tbody>
													{[...Array(5)].map((_, i) => (
														<tr key={i} className='border-b border-white/10'>
															<td className='py-2 px-2'><Skeleton height={14} width="70%" /></td>
															<td className='text-right py-2 px-2'><Skeleton height={14} width={30} className="ml-auto" /></td>
														</tr>
													))}
												</tbody>
											</table>
										</div>
									</div>} />
								) : uniquePlayerStats && (
									<div id='club-unique-player-stats' className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4 md:break-inside-avoid md:mb-4'>
										<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Unique Player Stats</h3>
										<p className='text-white text-sm md:text-base mb-3'>
											Unique players for the Club: <span className='font-bold'>{toNumber(teamData.numberOfPlayers).toLocaleString()}</span>
										</p>
										{matchday ? (
											<HeadCount playKey="club" rows={uniquePlayerRows(toNumber(teamData.numberOfPlayers), uniquePlayerStats)} />
										) : (
											<>
										<div className='overflow-x-auto'>
											<table className='w-full text-white text-sm'>
												<thead>
													<tr className='border-b border-white/20'>
														<th className='text-left py-2 px-2'>Stat</th>
														<th className='text-right py-2 px-2'>Unique Players</th>
													</tr>
												</thead>
												<tbody>
													{uniquePlayerStats.playersWhoScored > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players Who Scored</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWhoScored}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWhoAssisted > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players Who Assisted</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWhoAssisted}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWithOwnGoals > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players With Own Goals</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWithOwnGoals}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWithCleanSheets > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players With Clean Sheets</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWithCleanSheets}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWithMoM > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players With MoM</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWithMoM}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWithSaves > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players With Saves</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWithSaves}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWithYellowCards > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players With Yellow Cards</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWithYellowCards}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWithRedCards > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players With Red Cards</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWithRedCards}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWhoScoredPenalties > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players Who Scored Penalties</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWhoScoredPenalties}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWhoSavedPenalties > 0 && (
														<tr className='border-b border-white/10'>
															<td className='py-2 px-2'>Players Who Saved Penalties</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWhoSavedPenalties}</td>
														</tr>
													)}
													{uniquePlayerStats.playersWhoConcededPenalties > 0 && (
														<tr>
															<td className='py-2 px-2'>Players Who Conceded Penalties</td>
															<td className='text-right py-2 px-2 font-mono font-bold'>{uniquePlayerStats.playersWhoConcededPenalties}</td>
														</tr>
													)}
												</tbody>
											</table>
										</div>
											</>
										)}
									</div>
								)}

								{featureFlags.clubStatsClubRecordings && clubRecordings.length > 0 && (
									<RecordingsSection
										id='club-recordings'
										title='Club Recordings'
										subtitle='All club matches with a recording link for your current filters.'
										fixtures={clubRecordings}
										teamColumn={showClubRecordingsTeamColumn}
										collapseAfter={10}
										enableSeasonFilter
										testIdPrefix='club-recording'
									/>
								)}

								{/* Longest Active Streaks (whole club) */}
								{!isDataTableMode &&
									featureFlags.clubStatsLongestActiveStreaks &&
									((teamData.streakLeaders && teamData.streakLeaders.length > 0) ||
										(teamData.streakLeadersAllTime && teamData.streakLeadersAllTime.length > 0)) && (
										<div id='club-streak-leaders' className='md:break-inside-avoid md:mb-4'>
											<div className='bg-white/10 backdrop-blur-sm rounded-lg p-2 md:p-4'>
												<h3 className='section-title text-white font-semibold text-sm md:text-base mb-2'>Club Streaks</h3>
												{teamData.streakLeaders && teamData.streakLeaders.length > 0 && (
													<>
														<div className='flex items-center gap-2 mb-2'>
															<h4 className='sub-title text-white/85 font-medium text-xs md:text-sm'>Longest Active Streaks</h4>
															<FloatingTooltipTrigger
																interaction={matchday ? 'press' : 'hover'}
																className='inline-flex items-center justify-center w-4 h-4 text-[10px] rounded-full border border-white/40 text-white/80 cursor-help outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow/80'
																tooltip={
																	<>
																		Shows the player with the longest current run for each category across the full club (all XIs).
																	</>
																}
															>
																i
															</FloatingTooltipTrigger>
														</div>
														{matchday ? (
															<StreakFuses
																playKey={`club-streaks-now:${teamData.gamesPlayed}`}
																rows={teamData.streakLeaders}
																run='Active run'
																range={formatStreakRange}
																tips={{
																	wins: "Consecutive games won by the player while playing for the club.",
																	unbeaten: "Consecutive games without a loss while the player is on the pitch (wins or draws).",
																	goalsScored: "Consecutive games where the player scores at least once (goal or penalty).",
																	cleanSheets: "Consecutive clean sheets while the player plays.",
																	noCards: "Consecutive games with no yellow or red card while the player plays.",
																}}
																tip="Current active run for this streak category."
															/>
														) : (
														<StatTiles playKey={`club-streaks-now:${teamData.gamesPlayed}`} className='grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3'>
															{teamData.streakLeaders.map((row) => {
																const tipByCategory: Record<string, string> = {
																	wins: "Consecutive games won by the player while playing for the club.",
																	unbeaten: "Consecutive games without a loss while the player is on the pitch (wins or draws).",
																	goalsScored: "Consecutive games where the player scores at least once (goal or penalty).",
																	cleanSheets: "Consecutive clean sheets while the player plays.",
																	noCards: "Consecutive games with no yellow or red card while the player plays.",
																};
																const tip = tipByCategory[row.category] ?? "Current active run for this streak category.";
																return (
																	<FloatingTooltipTrigger
																		key={`active-${row.category}`}
																		className='bg-white/5 rounded-lg px-3 py-2 flex flex-col gap-0.5 cursor-help outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow/80'
																		tooltip={
																			<>
																				<p className='text-white/95 leading-snug'>{tip}</p>
																				<div className='mt-2 pt-2 border-t border-white/20 space-y-1 text-white/90'>
																					<p>Player: {row.playerName}</p>
																					<p>Active run: {row.value} in a row</p>
																					<p>Date range: {formatStreakRange(row.startDate, row.endDate) || "-"}</p>
																				</div>
																			</>
																		}
																	>
																		<span className='text-white/70 text-xs'>{row.label}</span>
																		<span className='text-white font-semibold text-sm md:text-base'>{row.playerName}</span>
																		<span className='text-dorkinians-yellow text-xs md:text-sm'>
																			<RollingNumber value={row.value} /> in a row{formatStreakRange(row.startDate, row.endDate)}
																		</span>
																	</FloatingTooltipTrigger>
																);
															})}
														</StatTiles>
														)}
													</>
												)}
												{teamData.streakLeadersAllTime && teamData.streakLeadersAllTime.length > 0 && (
													<>
														<div className='flex items-center gap-2 mb-2'>
															<h4 className='sub-title text-white/85 font-medium text-xs md:text-sm'>Longest All Time Streaks</h4>
															<FloatingTooltipTrigger
																interaction={matchday ? 'press' : 'hover'}
																className='inline-flex items-center justify-center w-4 h-4 text-[10px] rounded-full border border-white/40 text-white/80 cursor-help outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow/80'
																tooltip={
																	<>
																		Shows the player with the longest historical run for each category across the full club (all XIs).
																	</>
																}
															>
																i
															</FloatingTooltipTrigger>
														</div>
														{matchday ? (
															<StreakFuses
																playKey={`club-streaks-ever:${teamData.gamesPlayed}`}
																rows={teamData.streakLeadersAllTime}
																run='All-time run'
																range={formatStreakRange}
																tips={{
																	wins: "Longest historical run of games won by the player while playing for the club.",
																	unbeaten: "Longest historical run of games without a loss while the player is on the pitch (wins or draws).",
																	goalsScored: "Longest historical run of games where the player scores at least once (goal or penalty).",
																	cleanSheets: "Longest historical run of clean sheets while the player plays.",
																	noCards: "Longest historical run of games with no yellow or red card while the player plays.",
																}}
																tip="Longest all-time run for this streak category."
															/>
														) : (
														<StatTiles playKey={`club-streaks-ever:${teamData.gamesPlayed}`} className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
															{teamData.streakLeadersAllTime.map((row) => {
																const tipByCategory: Record<string, string> = {
																	wins: "Longest historical run of games won by the player while playing for the club.",
																	unbeaten: "Longest historical run of games without a loss while the player is on the pitch (wins or draws).",
																	goalsScored: "Longest historical run of games where the player scores at least once (goal or penalty).",
																	cleanSheets: "Longest historical run of clean sheets while the player plays.",
																	noCards: "Longest historical run of games with no yellow or red card while the player plays.",
																};
																const tip = tipByCategory[row.category] ?? "Longest all-time run for this streak category.";
																return (
																	<FloatingTooltipTrigger
																		key={`alltime-${row.category}`}
																		className='bg-white/[0.07] border border-white/20 rounded-lg px-3 py-2 flex flex-col gap-0.5 cursor-help outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow/80'
																		tooltip={
																			<>
																				<p className='text-white/95 leading-snug'>{tip}</p>
																				<div className='mt-2 pt-2 border-t border-white/20 space-y-1 text-white/90'>
																					<p>Player: {row.playerName}</p>
																					<p>All-time run: {row.value} in a row</p>
																					<p>Date range: {formatStreakRange(row.startDate, row.endDate) || "-"}</p>
																				</div>
																			</>
																		}
																	>
																		<span className='text-white/70 text-xs'>{row.label}</span>
																		<span className='text-white font-semibold text-sm md:text-base'>{row.playerName}</span>
																		<span className='text-white/90 text-xs md:text-sm'>
																			<RollingNumber value={row.value} /> in a row{formatStreakRange(row.startDate, row.endDate)}
																		</span>
																	</FloatingTooltipTrigger>
																);
															})}
														</StatTiles>
														)}
													</>
												)}
											</div>
										</div>
									)}
							</Reveal>
						);

						const dataTableContent = (
							<div className='overflow-x-auto flex flex-col'>
								{/* Team Stats Table */}
								<div className='flex-1 min-h-0'>
									<StatTable entries={filteredStatEntries} sortKey={`${"club"}:${teamData.gamesPlayed}:${teamData.goalsScored}`} playKey={`team:${"club"}`}>
										{([key, stat]) => <StatRow key={key} statKey={key} stat={stat} value={teamData[stat.statName as keyof TeamData]} teamData={teamData} />}
									</StatTable>
								</div>
							</div>
						);

						return (
							<>
								{!isDataTableMode && chartContent}
								{isDataTableMode && (
									isLoadingTeamData && !refreshing ? (
										<DataTableSkeleton />
									) : (
										dataTableContent
									)
								)}
								<div className='mt-4 flex justify-center pb-8 md:pb-12'>
									<ShareStatsButton kind='club' name='Dorkinians FC' testId='share-club-stats-button' />
								</div>
							</>
						);
					})()}
				</div>
			)}
		</div>
	);
}

