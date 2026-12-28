"use client";

import { motion } from "framer-motion";
import { useState, useEffect, useMemo, useRef, useSyncExternalStore, type MouseEvent as ReactMouseEvent } from "react";
import { crowThen } from "@/lib/motion/crow";
import React from "react";
import { useKeepInViewport } from "@/lib/hooks/useKeepInViewport";
import { Cog6ToothIcon, XMarkIcon, FunnelIcon, Bars3Icon, UserCircleIcon } from "@heroicons/react/24/outline";
import { useNavigationStore } from "@/lib/stores/navigation";
import { getActiveFilterCount } from "@/lib/utils/filterUtils";
import Image from "next/image";
import { featureFlags } from "@/config-and-release/config";
import { useProfileNavigation } from "@/lib/hooks/useProfileNavigation";
import { isDevelopBranchDeploy } from "@/lib/utils/isDevelopBranchDeploy";
import { usePathname } from "next/navigation";
import { useAppRouter } from "@/lib/hooks/useAppRouter";
import { scheduleProfileIntroBursts, shouldRunProfileIntro } from "@/lib/utils/profileNavIntro";
import { HoverTooltip } from "@/components/ui/Tooltip";

const MENU_INTRO_KEY = "stats-nav-menu-animated";
let menuIntroSnapshot = false;

function subscribeMenuIntro(_onStoreChange: () => void) {
	return () => {};
}

function getMenuIntroSnapshot(): boolean {
	if (typeof window === "undefined") return false;
	menuIntroSnapshot = localStorage.getItem(MENU_INTRO_KEY) === "true";
	return menuIntroSnapshot;
}

function getMenuIntroServerSnapshot(): boolean {
	return false;
}

function persistMenuIntroDone() {
	try {
		localStorage.setItem(MENU_INTRO_KEY, "true");
		menuIntroSnapshot = true;
	} catch {
		/* ignore */
	}
}

interface HeaderProps {
	onSettingsClick: () => void;
	isSettingsPage?: boolean;
	onFilterClick?: () => void;
	showFilterIcon?: boolean;
	onMenuClick?: () => void;
	showMenuIcon?: boolean;
}

export default function Header({
	onSettingsClick,
	isSettingsPage = false,
	onFilterClick,
	showFilterIcon = false,
	onMenuClick,
	showMenuIcon = false,
}: HeaderProps) {
	const { setMainPage, playerFilters, filterData, currentMainPage, selectedPlayer, isPlayerSelected } = useNavigationStore();
	const pathname = usePathname();
	const router = useAppRouter();
	const [showMenuTooltip, setShowMenuTooltip] = useState(false);
	const [showFilterTooltip, setShowFilterTooltip] = useState(false);
	const [showProfileTooltip, setShowProfileTooltip] = useState(false);
	// Hint boxes sit next to icons near the screen edge: keep them on screen.
	const menuHintRef = useRef<HTMLDivElement>(null);
	const menuHintArrowRef = useRef<HTMLDivElement>(null);
	const filterHintRef = useRef<HTMLDivElement>(null);
	const filterHintArrowRef = useRef<HTMLDivElement>(null);
	const profileHintRef = useRef<HTMLDivElement>(null);
	const profileHintArrowRef = useRef<HTMLDivElement>(null);
	useKeepInViewport(menuHintRef, showMenuTooltip, { arrowRef: menuHintArrowRef });
	useKeepInViewport(filterHintRef, showFilterTooltip, { arrowRef: filterHintArrowRef });
	useKeepInViewport(profileHintRef, showProfileTooltip, { arrowRef: profileHintArrowRef });
	/** Intro pulse finished this session (persisted flag comes from external store). */
	const [menuIntroPulseSessionDone, setMenuIntroPulseSessionDone] = useState(false);
	const menuIntroPulsePersisted = useSyncExternalStore(
		subscribeMenuIntro,
		getMenuIntroSnapshot,
		getMenuIntroServerSnapshot
	);
	const menuIntroPulseDone = menuIntroPulsePersisted || menuIntroPulseSessionDone;
	const [profileIntroPulse, setProfileIntroPulse] = useState(false);
	const [isMobile, setIsMobile] = useState(false);
	const menuTooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const filterTooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const profileTooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const menuIntroPersistedRef = useRef(false);
	const profileIntroCleanupRef = useRef<(() => void) | null>(null);

	const isProfileRoute = pathname?.startsWith("/profile/") ?? false;
	const showProfileIcon =
		featureFlags.playerProfile && (isProfileRoute || (isPlayerSelected && !!selectedPlayer));

	// Dismiss tooltips
	const dismissMenuTooltip = () => {
		if (menuTooltipTimeoutRef.current) {
			clearTimeout(menuTooltipTimeoutRef.current);
			menuTooltipTimeoutRef.current = null;
		}
		setShowMenuTooltip(false);
		localStorage.setItem("stats-nav-menu-tooltip-seen", "true");
	};

	const dismissFilterTooltip = () => {
		if (filterTooltipTimeoutRef.current) {
			clearTimeout(filterTooltipTimeoutRef.current);
			filterTooltipTimeoutRef.current = null;
		}
		setShowFilterTooltip(false);
		localStorage.setItem("stats-nav-filter-tooltip-seen", "true");
	};

	const dismissProfileTooltip = () => {
		if (profileTooltipTimeoutRef.current) {
			clearTimeout(profileTooltipTimeoutRef.current);
			profileTooltipTimeoutRef.current = null;
		}
		setShowProfileTooltip(false);
		localStorage.setItem("stats-nav-profile-tooltip-seen", "true");
	};

	const activeFilterCount = useMemo(() => getActiveFilterCount(playerFilters, filterData), [playerFilters, filterData]);

	// One-time obvious yellow ring bursts on mobile when a player is set (not on profile route)
	useEffect(() => {
		if (!isMobile || !showProfileIcon || isProfileRoute) return;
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
	}, [isMobile, showProfileIcon, isProfileRoute]);

	// Detect mobile on mount and resize
	useEffect(() => {
		const checkMobile = () => {
			setIsMobile(window.innerWidth < 768);
		};
		checkMobile();
		window.addEventListener("resize", checkMobile);
		return () => window.removeEventListener("resize", checkMobile);
	}, []);

	const chainProfileTooltipMobile = () => {
		if (!showProfileIcon) return;
		if (localStorage.getItem("stats-nav-profile-tooltip-seen")) return;
		profileTooltipTimeoutRef.current = setTimeout(() => {
			setShowProfileTooltip(true);
			profileTooltipTimeoutRef.current = setTimeout(() => {
				dismissProfileTooltip();
			}, 5000);
		}, 500);
	};

	// Sequential tooltips on mobile: menu → filter → player profile
	useEffect(() => {
		if (!showMenuIcon || typeof window === "undefined" || !isMobile) return;

		const hasSeenMenu = localStorage.getItem("stats-nav-menu-tooltip-seen");
		const hasSeenFilter = localStorage.getItem("stats-nav-filter-tooltip-seen");
		const hasSeenProfile = localStorage.getItem("stats-nav-profile-tooltip-seen");

		if (!hasSeenMenu) {
			// Defer setState out of the synchronous effect body (React Compiler rule)
			const showTimer = setTimeout(() => setShowMenuTooltip(true), 0);
			menuTooltipTimeoutRef.current = setTimeout(() => {
				dismissMenuTooltip();
				if (showFilterIcon && !localStorage.getItem("stats-nav-filter-tooltip-seen")) {
					setTimeout(() => {
						setShowFilterTooltip(true);
						filterTooltipTimeoutRef.current = setTimeout(() => {
							dismissFilterTooltip();
							chainProfileTooltipMobile();
						}, 5000);
					}, 500);
				} else {
					chainProfileTooltipMobile();
				}
			}, 5000);
			return () => {
				clearTimeout(showTimer);
				if (menuTooltipTimeoutRef.current) clearTimeout(menuTooltipTimeoutRef.current);
				if (filterTooltipTimeoutRef.current) clearTimeout(filterTooltipTimeoutRef.current);
				if (profileTooltipTimeoutRef.current) clearTimeout(profileTooltipTimeoutRef.current);
			};
		}

		if (showFilterIcon && !hasSeenFilter) {
			const showTimer = setTimeout(() => setShowFilterTooltip(true), 0);
			filterTooltipTimeoutRef.current = setTimeout(() => {
				dismissFilterTooltip();
				if (!hasSeenProfile) chainProfileTooltipMobile();
			}, 5000);
			return () => {
				clearTimeout(showTimer);
				if (filterTooltipTimeoutRef.current) clearTimeout(filterTooltipTimeoutRef.current);
				if (profileTooltipTimeoutRef.current) clearTimeout(profileTooltipTimeoutRef.current);
			};
		}

		if (!hasSeenProfile) {
			chainProfileTooltipMobile();
			return () => {
				if (profileTooltipTimeoutRef.current) clearTimeout(profileTooltipTimeoutRef.current);
			};
		}
	}, [showMenuIcon, showFilterIcon, isMobile, showProfileIcon]);

	// Handle click/touch to dismiss tooltips
	useEffect(() => {
		if (!showMenuTooltip && !showFilterTooltip && !showProfileTooltip) return;

		const handleClick = () => {
			if (showMenuTooltip) dismissMenuTooltip();
			if (showFilterTooltip) dismissFilterTooltip();
			if (showProfileTooltip) dismissProfileTooltip();
		};

		document.addEventListener("click", handleClick, true);
		document.addEventListener("touchstart", handleClick, true);

		return () => {
			document.removeEventListener("click", handleClick, true);
			document.removeEventListener("touchstart", handleClick, true);
		};
	}, [showMenuTooltip, showFilterTooltip, showProfileTooltip]);

	const persistMenuIntroPulseDone = () => {
		if (menuIntroPersistedRef.current) return;
		menuIntroPersistedRef.current = true;
		persistMenuIntroDone();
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

	const showAnyTooltip = showMenuTooltip || showFilterTooltip || showProfileTooltip;
	const showDevBadge = isDevelopBranchDeploy() && currentMainPage === "home";

	const { isPending: isProfileNavPending, navigateToProfile } = useProfileNavigation(selectedPlayer);

	const handleProfileClick = () => {
		if (!selectedPlayer) return;
		navigateToProfile(selectedPlayer);
	};

	const profileRingAttention = profileIntroPulse || showProfileTooltip;

	return (
		<>
			{/* Backdrop overlay when any tooltip is showing */}
			{showAnyTooltip && (
				<motion.div
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					className='fixed inset-0 bg-black/20 z-40'
					onClick={() => {
						if (showMenuTooltip) dismissMenuTooltip();
						if (showFilterTooltip) dismissFilterTooltip();
						if (showProfileTooltip) dismissProfileTooltip();
					}}
					onTouchStart={() => {
						if (showMenuTooltip) dismissMenuTooltip();
						if (showFilterTooltip) dismissFilterTooltip();
						if (showProfileTooltip) dismissProfileTooltip();
					}}
				/>
			)}
			<motion.header
				className='md:hidden fixed top-0 left-0 right-0 z-50 w-full'
				initial={isSettingsPage ? { y: 0 } : { y: -100 }}
				animate={{ y: 0 }}
				transition={isSettingsPage ? {} : { type: "spring", stiffness: 300, damping: 30 }}>
				<div className='flex items-center justify-between px-4 md:px-[15%] py-3 min-w-0'>
					{/* Club Logo and Dorkinians FC Text */}
					<HoverTooltip content='Click to return to homepage'>
						<motion.button
							whileHover={{ scale: 1.05 }}
							whileTap={{ scale: 0.95 }}
							onClick={handleLogoClick}
							aria-label='Return to homepage'
							className='flex-shrink-0 min-w-fit inline-flex items-center space-x-2 p-0 bg-transparent border-none h-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'>
						<div className='w-8 h-8 flex items-center justify-center flex-shrink-0'>
							<Image src='/icons/icon-96x96.png' alt='Dorkinians FC Logo' width={32} height={32} loading='eager' className='rounded-full' />
						</div>
						<span className='font-bold text-xl text-[var(--color-text-primary)] whitespace-nowrap flex-shrink-0'>Dorkinians FC</span>
						{showDevBadge ? (
							<span
								data-testid='home-dev-badge'
								className='text-[10px] font-semibold px-2 py-0.5 rounded-full bg-dorkinians-yellow text-black uppercase tracking-wide'>
								Dev
							</span>
						) : null}
						</motion.button>
					</HoverTooltip>

					{/* Right side icons */}
					<div className='flex items-center gap-0 min-[380px]:gap-1 flex-shrink-0'>
						{/* Burger Menu Icon - only show on stats pages */}
						{showMenuIcon && onMenuClick && (
							<div className='relative'>
								<HoverTooltip content={showMenuTooltip ? undefined : "Open stats navigation"}>
									<motion.button
										data-testid='header-menu'
										onClick={() => {
											dismissMenuTooltip();
											onMenuClick();
										}}
										className={`p-2 rounded-full hover:bg-[var(--color-surface)] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${
											showMenuTooltip ? "bg-dorkinians-yellow/20" : ""
										}`}
										whileHover={{ scale: 1.1 }}
										whileTap={{ scale: 0.9 }}
										initial={{ scale: 1 }}
										animate={
											showMenuTooltip
												? { scale: [1, 1.15, 1] }
												: menuIntroPulseDone
													? { scale: 1 }
													: { scale: [1, 1.15, 1] }
										}
										transition={
											showMenuTooltip
												? { duration: 0.6, repeat: Infinity }
												: menuIntroPulseDone
													? {}
													: { duration: 0.6, repeat: 2, delay: 0.5 }
										}
										onAnimationComplete={() => {
											if (showMenuTooltip || menuIntroPulseDone) return;
											persistMenuIntroPulseDone();
										}}
										aria-label='Open stats navigation'>
										<Bars3Icon className={`w-6 h-6 ${showMenuTooltip ? "text-dorkinians-yellow" : "text-[var(--color-text-primary)]"}`} />
									</motion.button>
								</HoverTooltip>
								{/* Tooltip - bottom left on mobile, top center on desktop */}
								{showMenuTooltip && (
									<motion.div
										ref={menuHintRef}
										data-testid='header-hint-menu'
										initial={{ opacity: 0, y: isMobile ? 10 : -10 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: isMobile ? 10 : -10 }}
										className={`absolute ${isMobile ? "top-full -left-8 mt-2" : "bottom-full left-1/2 transform -translate-x-1/2 mb-2"} px-3 py-2 bg-dorkinians-yellow text-black text-xs font-medium rounded-lg shadow-lg whitespace-nowrap z-50`}
										onClick={(e) => e.stopPropagation()}>
										Click to navigate sections
										<div
											ref={menuHintArrowRef}
											className={`absolute ${isMobile ? "bottom-full left-8 -mb-1 border-4 border-transparent border-b-dorkinians-yellow" : "top-full left-1/2 transform -translate-x-1/2 -mt-1 border-4 border-transparent border-t-dorkinians-yellow"}`}
										/>
									</motion.div>
								)}
							</div>
						)}
						{/* Filter Icon - only show on stats pages */}
						{showFilterIcon && onFilterClick && (
							<div className='relative'>
								<HoverTooltip content={showFilterTooltip ? undefined : "Open filters"}>
									<motion.button
										data-testid='header-filter'
										onClick={() => {
											dismissFilterTooltip();
											onFilterClick();
										}}
										className={`p-2 rounded-full hover:bg-[var(--color-surface)] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${
											showFilterTooltip ? "bg-dorkinians-yellow/20" : ""
										}`}
										whileHover={{ scale: 1.1 }}
										whileTap={{ scale: 0.9 }}
										initial={showFilterTooltip ? { scale: 1 } : {}}
										animate={showFilterTooltip ? { scale: [1, 1.15, 1] } : {}}
										transition={showFilterTooltip ? { duration: 0.6, repeat: Infinity } : {}}
										aria-label='Open filters'>
										<FunnelIcon className={`w-6 h-6 ${showFilterTooltip ? "text-dorkinians-yellow" : "text-[var(--color-text-primary)]"}`} />
										{activeFilterCount > 0 && (
											<span className='absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-dorkinians-yellow text-black text-xs font-bold rounded-full'>
												{activeFilterCount > 99 ? "99+" : activeFilterCount}
											</span>
										)}
									</motion.button>
								</HoverTooltip>
								{/* Filter Tooltip - bottom left on mobile */}
								{showFilterTooltip && isMobile && (
									<motion.div
										ref={filterHintRef}
										data-testid='header-hint-filter'
										initial={{ opacity: 0, y: 10 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: 10 }}
										className='absolute top-full mt-2 px-3 py-2 bg-dorkinians-yellow text-black text-xs font-medium rounded-lg shadow-lg whitespace-nowrap z-50'
										style={{ left: "-72px" }}
										onClick={(e) => e.stopPropagation()}>
										Click to open stats filters
										<div ref={filterHintArrowRef} className='absolute bottom-full -mb-1 border-4 border-transparent border-b-dorkinians-yellow' style={{ left: "72px" }} />
									</motion.div>
								)}
							</div>
						)}

						{/* Settings/Close Icon */}
						{showProfileIcon && (
							<div className='relative'>
								<HoverTooltip content={showProfileTooltip ? undefined : "Open player profile"}>
									<motion.button
										data-testid='header-profile'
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
										<UserCircleIcon className={`w-6 h-6 ${isProfileRoute ? "text-dorkinians-yellow-text" : "text-[var(--color-text-primary)]"}`} />
									</motion.button>
								</HoverTooltip>
								{showProfileTooltip && (
									<motion.div
										ref={profileHintRef}
										data-testid='header-hint-profile'
										initial={{ opacity: 0, y: 10 }}
										animate={{ opacity: 1, y: 0 }}
										className='absolute top-full right-0 mt-2 px-3 py-2 bg-dorkinians-yellow text-black text-xs font-medium rounded-lg shadow-lg whitespace-nowrap z-50'
										onClick={(e) => e.stopPropagation()}>
										Open player profile here
										<div ref={profileHintArrowRef} className='absolute bottom-full right-4 mb-0 border-4 border-transparent border-b-dorkinians-yellow' />
									</motion.div>
								)}
							</div>
						)}

						{/* Settings/Close Icon */}
						<HoverTooltip content={isSettingsPage ? "Close settings" : "Open settings"}>
							<motion.button
								data-testid='header-settings'
								onClick={onSettingsClick}
								className='p-2 rounded-full hover:bg-[var(--color-surface)] transition-colors flex items-center justify-center'
								whileHover={{ scale: 1.1 }}
								whileTap={{ scale: 0.9 }}
								aria-label={isSettingsPage ? "Close settings" : "Open settings"}>
								{isSettingsPage ? (
									<XMarkIcon className='w-6 h-6 text-[var(--color-text-primary)]' />
								) : (
									<Cog6ToothIcon className='w-6 h-6 text-[var(--color-text-primary)]' />
								)}
							</motion.button>
						</HoverTooltip>
					</div>
				</div>
			</motion.header>
		</>
	);
}
