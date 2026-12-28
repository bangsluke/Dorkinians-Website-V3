"use client";

import { motion } from "framer-motion";
import {
	Cog6ToothIcon,
	XMarkIcon,
	FunnelIcon,
	Bars3Icon,
	HomeIcon,
	ChartBarIcon,
	TrophyIcon,
	InformationCircleIcon,
	UserCircleIcon,
} from "@heroicons/react/24/outline";
import { prefetchPage } from "@/lib/utils/prefetchPage";
import { useNavigationStore, type MainPage, type StatsSubPage, type TOTWSubPage, type ClubInfoSubPage } from "@/lib/stores/navigation";
import Image from "next/image";
import { log } from "@/lib/utils/logger";
import Button from "@/components/ui/Button";
import { useState, useEffect, useMemo, useRef, useSyncExternalStore, type MouseEvent as ReactMouseEvent } from "react";
import { crowThen } from "@/lib/motion/crow";
import { useKeepInViewport } from "@/lib/hooks/useKeepInViewport";
import { featureFlags } from "@/config-and-release/config";
import { useProfileNavigation } from "@/lib/hooks/useProfileNavigation";
import { isDevelopBranchDeploy } from "@/lib/utils/isDevelopBranchDeploy";
import { usePathname } from "next/navigation";
import { useAppRouter } from "@/lib/hooks/useAppRouter";
import { scheduleProfileIntroBursts, shouldRunProfileIntro } from "@/lib/utils/profileNavIntro";
import { HoverTooltip } from "@/components/ui/Tooltip";

const emptySubscribe = () => () => {};

const MENU_INTRO_KEY = "stats-nav-menu-animated";

function getMenuIntroSnapshot(): boolean {
	if (typeof window === "undefined") return false;
	return localStorage.getItem(MENU_INTRO_KEY) === "true";
}

function getSidebarAnimatedSnapshot(): boolean {
	if (typeof window === "undefined") return true;
	return sessionStorage.getItem("sidebar-animated") === "true";
}

interface SidebarNavigationProps {
	onSettingsClick: () => void;
	isSettingsPage?: boolean;
	onFilterClick?: () => void;
	showFilterIcon?: boolean;
	onMenuClick?: () => void;
	showMenuIcon?: boolean;
}

const navigationItems = [
	{ id: "home" as MainPage, icon: HomeIcon, label: "Home", subPages: [] },
	{
		id: "stats" as MainPage,
		icon: ChartBarIcon,
		label: "Stats",
		subPages: [
			{ id: "player-stats" as StatsSubPage, label: "Player Stats" },
			{ id: "team-stats" as StatsSubPage, label: "Team Stats" },
			{ id: "club-stats" as StatsSubPage, label: "Club Stats" },
			{ id: "comparison" as StatsSubPage, label: "Player Comparison" },
		],
	},
	{
		id: "totw" as MainPage,
		icon: TrophyIcon,
		label: "TOTW",
		subPages: [
			{ id: "totw" as TOTWSubPage, label: "Team of the Week" },
			{ id: "players-of-month" as TOTWSubPage, label: "Players of the Month" },
		],
	},
	{
		id: "club-info" as MainPage,
		icon: InformationCircleIcon,
		label: "Club Info",
		subPages: [
			{ id: "club-information" as ClubInfoSubPage, label: "Club Information" },
			{ id: "league-information" as ClubInfoSubPage, label: "League Information" },
			{ id: "club-awards" as ClubInfoSubPage, label: "Club Captains and Awards" },
			{ id: "useful-links" as ClubInfoSubPage, label: "Useful Links" },
		],
	},
];

export default function SidebarNavigation({
	onSettingsClick,
	isSettingsPage = false,
	onFilterClick,
	showFilterIcon = false,
	onMenuClick,
	showMenuIcon = false,
}: SidebarNavigationProps) {
	const {
		currentMainPage,
		setMainPage,
		setStatsSubPage,
		setTOTWSubPage,
		setClubInfoSubPage,
		currentStatsSubPage,
		currentTOTWSubPage,
		currentClubInfoSubPage,
		playerFilters,
		filterData,
		selectedPlayer,
		isPlayerSelected,
	} = useNavigationStore();
	const pathname = usePathname();
	const router = useAppRouter();
	const [showTooltip, setShowTooltip] = useState(false);
	const [showFilterTooltip, setShowFilterTooltip] = useState(false);
	const [showProfileTooltip, setShowProfileTooltip] = useState(false);
	// Hint boxes are centred on icons near the screen edge: keep them on screen.
	const menuHintRef = useRef<HTMLDivElement>(null);
	const menuHintArrowRef = useRef<HTMLDivElement>(null);
	const filterHintRef = useRef<HTMLDivElement>(null);
	const filterHintArrowRef = useRef<HTMLDivElement>(null);
	const profileHintRef = useRef<HTMLDivElement>(null);
	const profileHintArrowRef = useRef<HTMLDivElement>(null);
	useKeepInViewport(menuHintRef, showTooltip, { arrowRef: menuHintArrowRef });
	useKeepInViewport(filterHintRef, showFilterTooltip, { arrowRef: filterHintArrowRef });
	useKeepInViewport(profileHintRef, showProfileTooltip, { arrowRef: profileHintArrowRef });
	const [menuIntroPulseSessionDone, setMenuIntroPulseSessionDone] = useState(false);
	const menuIntroPulsePersisted = useSyncExternalStore(
		emptySubscribe,
		getMenuIntroSnapshot,
		() => false
	);
	const menuIntroPulseDone = menuIntroPulsePersisted || menuIntroPulseSessionDone;
	const [profileIntroPulse, setProfileIntroPulse] = useState(false);
	const [isDesktopViewport, setIsDesktopViewport] = useState(false);
	const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
	const hasSidebarAnimated = useSyncExternalStore(
		emptySubscribe,
		getSidebarAnimatedSnapshot,
		() => true
	);
	const shouldAnimate = isMounted && !hasSidebarAnimated;
	const menuIntroPersistedRef = useRef(false);
	const profileTooltipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const profileIntroCleanupRef = useRef<(() => void) | null>(null);
	const showDevBadge = isDevelopBranchDeploy() && currentMainPage === "home";
	const isProfileRoute = pathname?.startsWith("/profile/") ?? false;
	const showProfileIcon =
		featureFlags.playerProfile && (isProfileRoute || (isPlayerSelected && !!selectedPlayer));

	// Calculate active filter count
	const activeFilterCount = useMemo(() => {
		if (!playerFilters) return 0;
		let count = 0;
		const filterChecks: Record<string, { counted: boolean; reason?: string; value?: any }> = {};

		// Count timeRange if not "allTime"
		const timeRangeCounted = playerFilters.timeRange?.type && playerFilters.timeRange.type !== "allTime";
		if (timeRangeCounted) count++;
		filterChecks.timeRange = {
			counted: timeRangeCounted,
			value: playerFilters.timeRange?.type,
			reason: timeRangeCounted ? `type is ${playerFilters.timeRange?.type}` : "type is allTime or missing",
		};

		// Count teams if selection deviates from "all teams" (similar to position/result/competition)
		// Empty array = all teams (no filter), so don't count
		// Non-empty array = check if it's all teams or a subset
		const allTeams = filterData?.teams?.map((team) => team.name) || [];
		const teams = playerFilters.teams || [];
		const hasAllTeams =
			teams.length === 0 || (allTeams.length > 0 && teams.length === allTeams.length && allTeams.every((team) => teams.includes(team)));
		const teamsCounted = !hasAllTeams && teams.length > 0;
		if (teamsCounted) count++;
		filterChecks.teams = {
			counted: teamsCounted,
			value: playerFilters.teams,
			reason: teamsCounted
				? `teams selection is subset (${teams.length}/${allTeams.length})`
				: hasAllTeams
					? "all teams selected (no filter)"
					: "teams array is empty or missing",
		};

		// Count location if not both Home and Away selected (length < 2 means filter is active)
		const locationCounted = !!(playerFilters.location?.length && playerFilters.location.length < 2);
		if (locationCounted) count++;
		filterChecks.location = {
			counted: locationCounted,
			value: playerFilters.location,
			reason: locationCounted
				? `location array has ${playerFilters.location?.length} items (need 2)`
				: `location array has ${playerFilters.location?.length || 0} items (both selected)`,
		};

		// Count opposition if mode is not "all" or searchTerm has value
		const oppositionMode = playerFilters.opposition?.mode ?? "all";
		const oppositionSearchTerm = playerFilters.opposition?.searchTerm;
		const oppositionSearchTermTrimmed = oppositionSearchTerm?.trim() || "";
		const oppositionCounted = !!(
			playerFilters.opposition &&
			(oppositionMode !== "all" || (oppositionSearchTerm && oppositionSearchTermTrimmed !== ""))
		);
		if (oppositionCounted) count++;
		filterChecks.opposition = {
			counted: oppositionCounted,
			value: { mode: oppositionMode, searchTerm: oppositionSearchTerm, searchTermTrimmed: oppositionSearchTermTrimmed },
			reason: oppositionCounted
				? oppositionMode !== "all"
					? `mode is "${oppositionMode}"`
					: `searchTerm has value: "${oppositionSearchTermTrimmed}"`
				: 'mode is "all" and searchTerm is empty',
		};

		// Count competition if mode is "individual" or types array has fewer than all 3 types
		const competitionMode = playerFilters.competition?.mode ?? "types";
		const defaultCompetitionTypes: ("League" | "Cup" | "Friendly")[] = ["League", "Cup", "Friendly"];
		const competitionTypes = playerFilters.competition?.types || [];
		const hasAllCompetitionTypes =
			defaultCompetitionTypes.every((type) => competitionTypes.includes(type as any)) &&
			competitionTypes.length === defaultCompetitionTypes.length;
		const competitionCounted = !!(
			playerFilters.competition &&
			(competitionMode === "individual" ||
				(!hasAllCompetitionTypes && competitionTypes.length > 0))
		);
		if (competitionCounted) count++;
		filterChecks.competition = {
			counted: competitionCounted,
			value: {
				mode: competitionMode,
				types: competitionTypes,
				hasAll: hasAllCompetitionTypes,
				searchTerm: playerFilters.competition?.searchTerm,
			},
			reason: competitionCounted
				? competitionMode === "individual"
					? `mode is "individual"`
					: !hasAllCompetitionTypes
						? `missing types (has ${competitionTypes.length}/3)`
						: `searchTerm has value: "${playerFilters.competition?.searchTerm}"`
				: 'mode is "types" with all 3 types selected and searchTerm empty',
		};

		// Count result if array has fewer than all 3 results (default is all 3)
		const defaultResults: ("Win" | "Draw" | "Loss")[] = ["Win", "Draw", "Loss"];
		const results = playerFilters.result || [];
		const hasAllResults = defaultResults.every((result) => results.includes(result as any)) && results.length === defaultResults.length;
		const resultCounted = !hasAllResults && results.length > 0;
		if (resultCounted) count++;
		filterChecks.result = {
			counted: resultCounted,
			value: results,
			reason: resultCounted ? `missing results (has ${results.length}/3)` : `all 3 results selected (${results.length}/3)`,
		};

		// Count position if array has fewer than all 4 positions (default is all 4)
		const defaultPositions: ("GK" | "DEF" | "MID" | "FWD")[] = ["GK", "DEF", "MID", "FWD"];
		const positions = playerFilters.position || [];
		const hasAllPositions = defaultPositions.every((pos) => positions.includes(pos as any)) && positions.length === defaultPositions.length;
		const positionCounted = !hasAllPositions && positions.length > 0;
		if (positionCounted) count++;
		filterChecks.position = {
			counted: positionCounted,
			value: positions,
			reason: positionCounted ? `missing positions (has ${positions.length}/4)` : `all 4 positions selected (${positions.length}/4)`,
		};

		return count;
	}, [playerFilters, filterData]);

	// Mark sidebar as animated once we decide to play the intro (external store write only)
	useEffect(() => {
		if (shouldAnimate) {
			try {
				sessionStorage.setItem("sidebar-animated", "true");
			} catch {
				/* ignore */
			}
		}
	}, [shouldAnimate]);

	useEffect(() => {
		if (typeof window === "undefined") return;
		const mq = window.matchMedia("(min-width: 768px)");
		const apply = () => setIsDesktopViewport(mq.matches);
		apply();
		mq.addEventListener("change", apply);
		return () => mq.removeEventListener("change", apply);
	}, []);

	// One-time profile ring bursts on desktop when a player is set (sidebar visible md+)
	useEffect(() => {
		if (!isDesktopViewport || !showProfileIcon || isProfileRoute) return;
		if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
			try {
				localStorage.setItem("stats-nav-profile-intro-done", "true");
			} catch {
				/* ignore */
			}
			return;
		}
		if (!shouldRunProfileIntro()) return;
		profileIntroCleanupRef.current?.();
		profileIntroCleanupRef.current = scheduleProfileIntroBursts(setProfileIntroPulse);
		return () => {
			profileIntroCleanupRef.current?.();
			profileIntroCleanupRef.current = null;
		};
	}, [isDesktopViewport, showProfileIcon, isProfileRoute]);

	const dismissProfileTooltip = () => {
		if (profileTooltipTimeoutRef.current) {
			clearTimeout(profileTooltipTimeoutRef.current);
			profileTooltipTimeoutRef.current = null;
		}
		setShowProfileTooltip(false);
		localStorage.setItem("stats-nav-profile-tooltip-seen", "true");
	};

	const chainProfileTooltipDesktop = () => {
		if (!showProfileIcon) return;
		if (localStorage.getItem("stats-nav-profile-tooltip-seen")) return;
		profileTooltipTimeoutRef.current = setTimeout(() => {
			setShowProfileTooltip(true);
			profileTooltipTimeoutRef.current = setTimeout(() => dismissProfileTooltip(), 5000);
		}, 500);
	};

	// First-visit tooltips on desktop: menu → filter → profile
	useEffect(() => {
		if (!showMenuIcon || typeof window === "undefined") return;

		const timers: ReturnType<typeof setTimeout>[] = [];
		const hasSeenMenu = localStorage.getItem("stats-nav-menu-tooltip-seen");
		const hasSeenFilter = localStorage.getItem("stats-nav-filter-tooltip-seen");

		if (!hasSeenMenu) {
			timers.push(setTimeout(() => setShowTooltip(true), 0));
			timers.push(
				setTimeout(() => {
					setShowTooltip(false);
					localStorage.setItem("stats-nav-menu-tooltip-seen", "true");
					if (showFilterIcon && !localStorage.getItem("stats-nav-filter-tooltip-seen")) {
						timers.push(
							setTimeout(() => {
								setShowFilterTooltip(true);
								timers.push(
									setTimeout(() => {
										setShowFilterTooltip(false);
										localStorage.setItem("stats-nav-filter-tooltip-seen", "true");
										if (!localStorage.getItem("stats-nav-profile-tooltip-seen") && showProfileIcon) chainProfileTooltipDesktop();
									}, 5000)
								);
							}, 500)
						);
					} else if (!localStorage.getItem("stats-nav-profile-tooltip-seen") && showProfileIcon) {
						chainProfileTooltipDesktop();
					}
				}, 5000)
			);
			return () => timers.forEach(clearTimeout);
		}

		if (showFilterIcon && !hasSeenFilter) {
			const showTimer = setTimeout(() => setShowFilterTooltip(true), 0);
			const filterTimer = setTimeout(() => {
				setShowFilterTooltip(false);
				localStorage.setItem("stats-nav-filter-tooltip-seen", "true");
				if (!localStorage.getItem("stats-nav-profile-tooltip-seen") && showProfileIcon) chainProfileTooltipDesktop();
			}, 5000);
			return () => {
				clearTimeout(showTimer);
				clearTimeout(filterTimer);
			};
		}

		if (!localStorage.getItem("stats-nav-profile-tooltip-seen") && showProfileIcon) {
			chainProfileTooltipDesktop();
		}
	}, [showMenuIcon, showFilterIcon, showProfileIcon]);

	useEffect(() => {
		if (!showTooltip && !showFilterTooltip && !showProfileTooltip) return;
		const dismiss = () => {
			if (showTooltip) {
				setShowTooltip(false);
				localStorage.setItem("stats-nav-menu-tooltip-seen", "true");
			}
			if (showFilterTooltip) {
				setShowFilterTooltip(false);
				localStorage.setItem("stats-nav-filter-tooltip-seen", "true");
			}
			if (showProfileTooltip) dismissProfileTooltip();
		};
		document.addEventListener("click", dismiss, true);
		document.addEventListener("touchstart", dismiss, true);
		return () => {
			document.removeEventListener("click", dismiss, true);
			document.removeEventListener("touchstart", dismiss, true);
		};
	}, [showTooltip, showFilterTooltip, showProfileTooltip]);

	const persistMenuIntroPulseDone = () => {
		if (menuIntroPersistedRef.current) return;
		menuIntroPersistedRef.current = true;
		try {
			localStorage.setItem(MENU_INTRO_KEY, "true");
		} catch {
			/* ignore */
		}
		setMenuIntroPulseSessionDone(true);
	};

	const handleLogoClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
		crowThen(e.currentTarget.querySelector("img"), () => {
			setMainPage("home");
			if (pathname !== "/") {
				router.push("/");
			}
		});
	};

	const handleSubPageClick = (mainPageId: MainPage, subPageId: string) => {
		setMainPage(mainPageId);
		if (mainPageId === "stats") {
			setStatsSubPage(subPageId as StatsSubPage);
		} else if (mainPageId === "totw") {
			setTOTWSubPage(subPageId as TOTWSubPage);
		} else if (mainPageId === "club-info") {
			setClubInfoSubPage(subPageId as ClubInfoSubPage);
		}
		if (pathname !== "/") {
			router.push("/");
		}
	};

	const isSubPageActive = (mainPageId: MainPage, subPageId: string): boolean => {
		if (mainPageId === "stats" && currentMainPage === "stats") {
			return currentStatsSubPage === subPageId;
		} else if (mainPageId === "totw" && currentMainPage === "totw") {
			return currentTOTWSubPage === subPageId;
		} else if (mainPageId === "club-info" && currentMainPage === "club-info") {
			return currentClubInfoSubPage === subPageId;
		}
		return false;
	};

	const { isPending: isProfileNavPending, navigateToProfile } = useProfileNavigation(selectedPlayer);

	const handleProfileClick = () => {
		if (!selectedPlayer) return;
		navigateToProfile(selectedPlayer);
	};

	const profileRingAttention = profileIntroPulse || showProfileTooltip;

	return (
		<motion.aside
			className='hidden md:flex fixed left-0 top-0 bottom-0 z-50 w-[220px] min-[1920px]:w-[256px] flex-col'
			initial={{ x: 0 }}
			animate={{ x: 0 }}
			transition={{ duration: 0 }}>
			{/* Sidebar container */}
			<div className='h-full w-full flex flex-col'>
				{/* Header Section */}
				<div className='flex flex-col items-center px-4 py-4 border-b border-white/10'>
					{/* Club Logo */}
					<HoverTooltip content='Click to return to homepage'>
						<motion.button
							whileHover={{ scale: 1.05 }}
							whileTap={{ scale: 0.95 }}
							onClick={handleLogoClick}
							aria-label='Return to homepage'
							className='flex flex-col items-center space-y-2.5 mb-3 p-0 bg-transparent border-none h-auto w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'>
						<div className='w-16 h-16 flex items-center justify-center'>
							<Image src='/icons/icon-96x96.png' alt='Dorkinians FC Logo' width={64} height={64} loading='eager' className='rounded-full' />
						</div>
						<span className='font-bold text-xl text-[var(--color-text-primary)] text-center whitespace-nowrap'>Dorkinians FC</span>
						{showDevBadge ? (
							<span
								data-testid='home-dev-badge-sidebar'
								className='text-[10px] font-semibold px-2 py-0.5 rounded-full bg-dorkinians-yellow text-black uppercase tracking-wide'>
								Dev
							</span>
						) : null}
						</motion.button>
					</HoverTooltip>
					<div className='flex items-center justify-center gap-1 w-full'>
						{/* Burger Menu Icon - only show on stats pages */}
						{showMenuIcon && onMenuClick && (
							<div className='relative'>
								<HoverTooltip content={showTooltip ? undefined : "Open stats navigation"}>
									<motion.button
										data-testid='nav-sidebar-menu'
									onClick={() => {
										setShowTooltip(false);
										localStorage.setItem("stats-nav-menu-tooltip-seen", "true");
										onMenuClick();
									}}
									className={`p-2 rounded-full hover:bg-[var(--color-surface)] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-transparent ${
										showTooltip ? "bg-dorkinians-yellow/20" : ""
									}`}
									whileHover={{ scale: 1.1 }}
									whileTap={{ scale: 0.9 }}
									initial={{ scale: 1 }}
									animate={
										showTooltip ? { scale: [1, 1.15, 1] } : menuIntroPulseDone ? { scale: 1 } : { scale: [1, 1.15, 1] }
									}
									transition={
										showTooltip
											? { duration: 0.6, repeat: Infinity }
											: menuIntroPulseDone
												? {}
												: { duration: 0.6, repeat: 2, delay: 0.5 }
									}
									onAnimationComplete={() => {
										if (showTooltip || menuIntroPulseDone) return;
										persistMenuIntroPulseDone();
									}}
										aria-label='Open stats navigation'>
										<Bars3Icon className={`w-7 h-7 ${showTooltip ? "text-dorkinians-yellow" : "text-[var(--color-text-primary)]"}`} />
									</motion.button>
								</HoverTooltip>
								{/* Tooltip */}
								{showTooltip && (
									<motion.div
										ref={menuHintRef}
										data-testid='nav-hint-menu'
										initial={{ opacity: 0, y: -10 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: -10 }}
										className='absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-dorkinians-yellow text-black text-xs font-medium rounded-lg shadow-lg whitespace-nowrap z-50'>
										Click to navigate sections
										<div ref={menuHintArrowRef} className='absolute top-full left-1/2 transform -translate-x-1/2 -mt-1 border-4 border-transparent border-t-dorkinians-yellow' />
									</motion.div>
								)}
							</div>
						)}
						{/* Filter Icon - only show on stats pages */}
						{showFilterIcon && onFilterClick && (
							<div className='relative'>
								<HoverTooltip content={showFilterTooltip ? undefined : "Open filters"}>
									<motion.button
										data-testid='nav-sidebar-filter'
									onClick={() => {
										setShowFilterTooltip(false);
										onFilterClick();
									}}
									className={`p-2 rounded-full hover:bg-[var(--color-surface)] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-transparent ${
										showFilterTooltip ? "bg-dorkinians-yellow/20" : ""
									}`}
									whileHover={{ scale: 1.1 }}
									whileTap={{ scale: 0.9 }}
									initial={showFilterTooltip ? { scale: 1 } : {}}
									animate={showFilterTooltip ? { scale: [1, 1.15, 1] } : {}}
									transition={showFilterTooltip ? { duration: 0.6, repeat: Infinity } : {}}
										aria-label='Open filters'>
										<FunnelIcon className={`w-7 h-7 ${showFilterTooltip ? "text-dorkinians-yellow" : "text-[var(--color-text-primary)]"}`} />
										{activeFilterCount > 0 && (
											<span className='absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-dorkinians-yellow text-black text-xs font-bold rounded-full'>
												{activeFilterCount > 99 ? "99+" : activeFilterCount}
											</span>
										)}
									</motion.button>
								</HoverTooltip>
								{/* Filter Tooltip */}
								{showFilterTooltip && (
									<motion.div
										ref={filterHintRef}
										data-testid='nav-hint-filter'
										initial={{ opacity: 0, y: -10 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: -10 }}
										className='absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-dorkinians-yellow text-black text-xs font-medium rounded-lg shadow-lg whitespace-nowrap z-50'>
										Click to open stats filters
										<div ref={filterHintArrowRef} className='absolute top-full left-1/2 transform -translate-x-1/2 -mt-1 border-4 border-transparent border-t-dorkinians-yellow' />
									</motion.div>
								)}
							</div>
						)}
						{/* Settings Icon */}
						{showProfileIcon && (
							<div className='relative'>
								<HoverTooltip content={showProfileTooltip ? undefined : "Open player profile"}>
									<motion.button
										data-testid='nav-sidebar-profile'
									onClick={() => {
										dismissProfileTooltip();
										handleProfileClick();
									}}
									disabled={isProfileNavPending}
									className={`p-2 rounded-full transition-all duration-200 flex items-center justify-center ${
										isProfileRoute
											? "ring-[3px] ring-dorkinians-yellow ring-offset-2 ring-offset-[var(--color-bg)] bg-dorkinians-yellow/20"
											: "hover:bg-[var(--color-surface)]"
									} ${
										profileRingAttention && !isProfileRoute
											? "ring-[3px] ring-dorkinians-yellow ring-offset-2 ring-offset-[var(--color-bg)] shadow-[0_0_22px_rgba(232,197,71,0.9)] scale-105"
											: ""
									}`}
									whileHover={isProfileNavPending ? undefined : { scale: 1.1 }}
									whileTap={isProfileNavPending ? undefined : { scale: 0.9 }}
										aria-label='Open player profile'>
										<UserCircleIcon className={`w-7 h-7 ${isProfileRoute ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)]"}`} />
									</motion.button>
								</HoverTooltip>
								{showProfileTooltip && (
									<motion.div
										ref={profileHintRef}
										data-testid='nav-hint-profile'
										initial={{ opacity: 0, y: -10 }}
										animate={{ opacity: 1, y: 0 }}
										className='absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-dorkinians-yellow text-black text-xs font-medium rounded-lg shadow-lg whitespace-nowrap z-50'
										onClick={(e) => e.stopPropagation()}>
										Open player profile here
										<div ref={profileHintArrowRef} className='absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-dorkinians-yellow' />
									</motion.div>
								)}
							</div>
						)}

						{/* Settings Icon */}
						<HoverTooltip content={isSettingsPage ? "Close settings" : "Open settings"}>
							<motion.button
								data-testid='nav-sidebar-settings'
							onClick={onSettingsClick}
							className={`p-2 rounded-full transition-colors flex items-center justify-center ${
								isSettingsPage ? "bg-[var(--color-secondary)]/20 hover:bg-[var(--color-secondary)]/30" : "hover:bg-[var(--color-surface)]"
							}`}
							whileHover={{ scale: 1.1 }}
							whileTap={{ scale: 0.9 }}
								aria-label={isSettingsPage ? "Close settings" : "Open settings"}>
								{isSettingsPage ? (
									<XMarkIcon className='w-7 h-7 text-dorkinians-yellow-text' />
								) : (
									<Cog6ToothIcon className='w-7 h-7 text-[var(--color-text-primary)]' />
								)}
							</motion.button>
						</HoverTooltip>
					</div>
				</div>

				{/* Navigation Section */}
				<nav className='flex-1 flex flex-col px-3 py-3 space-y-1.5 overflow-y-auto'>
					{navigationItems.map((item) => {
						const Icon = item.icon;
						const hasSubPages = item.subPages && item.subPages.length > 0;
						// Check if any sub-page is active for this parent
						const hasActiveSubPage = hasSubPages && item.subPages.some((subPage) => isSubPageActive(item.id, subPage.id));
						// Parent is active if it's the current main page OR if any of its sub-pages is active
						const isActive = !isProfileRoute && (currentMainPage === item.id || hasActiveSubPage) && !isSettingsPage;

						return (
							<div key={item.id} className='space-y-1'>
								<motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
									<button
										data-testid={`nav-sidebar-${item.id}`}
										onPointerEnter={() => prefetchPage(item.id)}
										onClick={() => {
											log("info", "?? [SidebarNavigation] Button clicked:", item.id);
											setMainPage(item.id);

											// Set default sub-page for pages with sub-pages
											if (item.id === "stats") {
												setStatsSubPage("player-stats");
											} else if (item.id === "totw") {
												setTOTWSubPage("totw");
											} else if (item.id === "club-info") {
												setClubInfoSubPage("club-information");
											}
										if (pathname !== "/") {
											router.push("/");
										}
										}}
										className={`group w-full flex items-center space-x-3 px-3 py-2.5 justify-start rounded-2xl border-none outline-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-dorkinians-yellow focus-visible:ring-offset-1 focus-visible:ring-offset-transparent ${
											isActive
												? "text-dorkinians-yellow-text bg-dorkinians-yellow/20"
												: "bg-transparent text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]"
										}`}>
										<Icon
											className={`w-7 h-7 flex-shrink-0 ${isActive ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)] group-hover:text-dorkinians-yellow-text-hover"}`}
										/>
										<span
											className={`text-base font-medium flex-1 text-left ${isActive ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)] group-hover:text-dorkinians-yellow-text-hover"}`}>
											{item.label}
										</span>
									</button>
								</motion.div>
								{hasSubPages && (
									<div className='pl-4 space-y-0.5'>
										{item.subPages.map((subPage) => {
											const isSubActive = isSubPageActive(item.id, subPage.id) && !isSettingsPage && !isProfileRoute;
											return (
												<motion.div key={subPage.id} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
													<button
														data-testid={`nav-sidebar-${subPage.id}`}
														onPointerEnter={() => subPage.id === "club-stats" && prefetchPage("club-stats")}
														onClick={() => handleSubPageClick(item.id, subPage.id)}
														className={`group w-full flex items-center px-3 py-1.5 text-left justify-start rounded-2xl border-none outline-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-dorkinians-yellow focus-visible:ring-offset-1 focus-visible:ring-offset-transparent ${
															isSubActive
																? "text-dorkinians-yellow-text bg-dorkinians-yellow/20"
																: "bg-transparent text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]"
														}`}>
														<span
															className={`text-sm font-medium ${isSubActive ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)] group-hover:text-dorkinians-yellow-text-hover"}`}>
															{subPage.label}
														</span>
													</button>
												</motion.div>
											);
										})}
									</div>
								)}
							</div>
						);
					})}
				</nav>
			</div>
		</motion.aside>
	);
}
