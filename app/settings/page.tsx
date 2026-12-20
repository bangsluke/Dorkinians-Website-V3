"use client";

import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { useNavigationStore } from "@/lib/stores/navigation";
import {
	HomeIcon,
	ChartBarIcon,
	TrophyIcon,
	InformationCircleIcon,
	ArrowLeftIcon,
	ArrowPathIcon,
	BugAntIcon,
	ShieldCheckIcon,
	BookOpenIcon,
	ShareIcon,
} from "@heroicons/react/24/outline";
import { appConfig } from "@/config/config";
import { APP_VERSION } from "@/lib/config-and-release/appVersion";
import dynamic from "next/dynamic";
import FeedbackModal from "@/components/modals/FeedbackModal";
import DataPrivacyModal from "@/components/modals/DataPrivacyModal";
import { UmamiEvents } from "@/lib/analytics/events";
import { trackEvent } from "@/lib/utils/trackEvent";
import { useAppRouter } from "@/lib/hooks/useAppRouter";
import { groupReleaseNotesByMajor } from "@/lib/config-and-release/releaseNotes";

// Dynamically import PWA components to avoid SSR issues
// [COMMENTED OUT: Check for Updates Section] - UpdateToast import disabled as it's only used for manual check on Settings page
// const UpdateToast = dynamic(() => import("@/components/UpdateToast"), { ssr: false });
const PWAInstallButton = dynamic(() => import("@/components/admin/PWAInstallButton"), { ssr: false });

const navigationItems = [
	{
		id: "home",
		icon: HomeIcon,
		label: "Home",
		subPages: [],
	},
	{
		id: "stats",
		icon: ChartBarIcon,
		label: "Stats",
		subPages: [
			{ id: "player-stats", label: "Player Stats" },
			{ id: "team-stats", label: "Team Stats" },
			{ id: "club-stats", label: "Club Stats" },
			{ id: "comparison", label: "Player Comparison" },
		],
	},
	{
		id: "totw",
		icon: TrophyIcon,
		label: "TOTW",
		subPages: [
			{ id: "totw", label: "Team of the Week" },
			{ id: "players-of-month", label: "Players of the Month" },
		],
	},
	{
		id: "club-info",
		icon: InformationCircleIcon,
		label: "Club Info",
		subPages: [
			{ id: "club-information", label: "Club Information" },
			{ id: "league-information", label: "League Information" },
			{ id: "club-awards", label: "Club Captains and Awards" },
			{ id: "useful-links", label: "Useful Links" },
		],
	},
];

interface SiteDetails {
	lastSeededStats: string | null;
	versionReleaseDetails: string | null;
	updatesToCome: string | null;
	statLimitations: string | null;
	lastSeedOutcome?: string | null;
	lastSeedFinishedAt?: string | null;
	lastSeedFailureReason?: string | null;
	lastSeedFailureSummary?: string | null;
}

export default function SettingsPage() {
	const router = useAppRouter();
	const { setMainPage, setStatsSubPage, setTOTWSubPage, setClubInfoSubPage } = useNavigationStore();
	// [COMMENTED OUT: Check for Updates Section] - State variables for manual update check functionality
	// const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
	// const [updateStatus, setUpdateStatus] = useState<string | null>(null);
	const [showFeedbackModal, setShowFeedbackModal] = useState(false);
	const [showDataPrivacyModal, setShowDataPrivacyModal] = useState(false);
	const [siteDetails, setSiteDetails] = useState<SiteDetails | null>(null);
	// [COMMENTED OUT: Check for Updates Section] - Last update date state (only used by manual check section)
	// const [lastUpdateDate, setLastUpdateDate] = useState<Date | null>(null);
	const [expandedCards, setExpandedCards] = useState<{ [key: string]: boolean }>({
		isSiteNavigationExpanded: true,
		versionReleaseDetails: false,
		updatesToCome: false,
		statLimitations: false,
	});

	const handleNavigationClick = (e: React.MouseEvent, pageId: string) => {
		e.stopPropagation();
		setMainPage(pageId as any);
		router.push("/");
	};

	const handleSubPageClick = (e: React.MouseEvent, mainPageId: string, subPageId: string) => {
		e.stopPropagation();
		setMainPage(mainPageId as any);

		// Set the appropriate sub-page based on the main page
		switch (mainPageId) {
			case "stats":
				setStatsSubPage(subPageId as any);
				break;
			case "totw":
				setTOTWSubPage(subPageId as any);
				break;
			case "club-info":
				setClubInfoSubPage(subPageId as any);
				break;
		}
		router.push("/");
	};

	const handleBackClick = () => {
		router.push("/");
	};

	const handleSettingsClick = () => {
		// Restore previous main page from localStorage before navigating
		if (typeof window !== "undefined") {
			const previousMainPage = localStorage.getItem("dorkinians-previous-main-page");
			if (previousMainPage && previousMainPage !== "settings") {
				// Set the previous page in localStorage as current before navigating
				localStorage.setItem("dorkinians-current-main-page", previousMainPage);
				// Sub-page state should already be in localStorage from when it was set
				// The initializeFromStorage() function will restore it when the page loads
			} else {
				// Fallback to home if no previous page
				localStorage.setItem("dorkinians-current-main-page", "home");
			}
		}
		router.push("/");
	};

	// [COMMENTED OUT: Check for Updates Section] - Manual update check handler function
	// To re-enable: Uncomment this function and restore the state variables above
	// const handleCheckForUpdate = async () => {
	// 	setIsCheckingUpdate(true);
	// 	setUpdateStatus(null);
	//
	// 	try {
	// 		// Dynamically import PWA service to avoid SSR issues
	// 		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
	// 		const updateInfo = await pwaUpdateService.checkForUpdates();
	// 		if (updateInfo.isUpdateAvailable) {
	// 			setUpdateStatus(`Update available: Version ${updateInfo.version}`);
	// 			// Show update toast on settings page
	// 			setShowUpdateToast(true);
	// 		} else {
	// 			setUpdateStatus("No updates available");
	// 		}
	// 	} catch (error) {
	// 		setUpdateStatus("Error checking for updates");
	// 	} finally {
	// 		setIsCheckingUpdate(false);
	// 	}
	// };

	// [COMMENTED OUT: Check for Updates Section] - Update toast state (only used by manual check section)
	// const [showUpdateToast, setShowUpdateToast] = useState(false);
	const [shareCopied, setShareCopied] = useState(false);

	const handleShareSite = async () => {
		const url = window.location.origin; // Root URL, not settings page
		
		if (navigator.share) {
			// Web Share API (mobile/iOS/Android)
			try {
				await navigator.share({
					title: 'Dorkinians FC Statistics Website',
					text: 'Check out the Dorkinians FC Statistics Website',
					url: url,
				});
				trackEvent(UmamiEvents.ShareSiteTriggered, { method: "webShare", status: "success" });
			} catch (error) {
				// User cancelled or error occurred
				const aborted = error instanceof Error && error.name === "AbortError";
				trackEvent(UmamiEvents.ShareSiteTriggered, {
					method: "webShare",
					status: aborted ? "cancelled" : "error",
				});
				console.log('Share cancelled');
			}
		} else {
			// Fallback: Copy to clipboard (desktop)
			try {
				await navigator.clipboard.writeText(url);
				setShareCopied(true);
				trackEvent(UmamiEvents.ShareSiteTriggered, { method: "clipboard", status: "success" });
				setTimeout(() => setShareCopied(false), 2000);
			} catch (error) {
				console.error('Failed to copy URL:', error);
				trackEvent(UmamiEvents.ShareSiteTriggered, { method: "clipboard", status: "error" });
			}
		}
	};

	useEffect(() => {
		trackEvent(UmamiEvents.SettingsOpened, { source: "settings_page" });
	}, []);

	// Fetch site details and last update date on mount
	useEffect(() => {
		const fetchSiteDetails = async () => {
			try {
				const response = await fetch("/api/site-details");
				if (response.ok) {
					const data = await response.json();
					setSiteDetails(data);
				}
			} catch (error) {
				console.error("Failed to fetch site details:", error);
			}
		};
		fetchSiteDetails();

		// [COMMENTED OUT: Check for Updates Section] - Load last update date logic (only used by manual check section)
		// To re-enable: Uncomment this block and restore the lastUpdateDate state variable
		// const loadLastUpdateDate = async () => {
		// 	try {
		// 		const { pwaUpdateService } = await import("@/lib/services/pwaUpdateService");
		// 		const date = pwaUpdateService.getLastUpdateDate();
		// 		setLastUpdateDate(date);
		// 	} catch (error) {
		// 		console.error("Failed to load last update date:", error);
		// 	}
		// };
		// loadLastUpdateDate();
	}, []);

	const formatDate = (dateString: string | null) => {
		if (!dateString) return "Never";
		try {
			return new Date(dateString).toLocaleString();
		} catch {
			return dateString;
		}
	};

	const formatLastSeedAttempt = (details: SiteDetails | null) => {
		if (!details?.lastSeedOutcome) return null;
		if (details.lastSeedOutcome === "success") {
			const finished = details.lastSeedFinishedAt ? ` (${formatDate(details.lastSeedFinishedAt)})` : "";
			return { tone: "success" as const, text: `Last seed attempt: Success${finished}` };
		}
		const reason =
			details.lastSeedFailureReason || details.lastSeedFailureSummary || "seed attempt failed";
		return { tone: "failure" as const, text: `Last seed attempt: Failure — ${reason}` };
	};

	// [COMMENTED OUT: Check for Updates Section] - Format last update date function (only used by manual check section)
	// To re-enable: Uncomment this function and restore the lastUpdateDate state variable
	// const formatLastUpdateDate = (date: Date | null): string => {
	// 	if (!date) return "";
	// 	try {
	// 		const day = String(date.getDate()).padStart(2, "0");
	// 		const month = String(date.getMonth() + 1).padStart(2, "0");
	// 		const year = date.getFullYear();
	// 		return `${day}/${month}/${year}`;
	// 	} catch {
	// 		return "";
	// 	}
	// };

	const toggleCard = (cardKey: string) => {
		setExpandedCards((prev) => ({
			...prev,
			[cardKey]: !prev[cardKey],
		}));
	};

	return (
		<>
			{/* Settings Content */}
			<div className='h-full flex flex-col'>
				{/* Header */}
				<div className='flex items-center pt-2 pb-2 px-6'>
					<h1 className='text-2xl font-bold text-white' data-testid="settings-heading">Settings</h1>
				</div>

				{/* Navigation List - Two Column Layout on Desktop */}
				<div className='flex-1 px-6 pb-6 overflow-y-auto'>
					<div className='grid grid-cols-1 md:grid-cols-2 md:gap-6'>
						{/* Left Column */}
						<div className='space-y-4'>
					{/* Add App to Home Screen Button */}
					<div>
						<PWAInstallButton />
					</div>

					{/* Documentation Link */}
					<div>
						<motion.a
							href={appConfig.documentationUrl}
							target='_blank'
							rel='noopener noreferrer'
							className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 text-left block'
							whileHover={{ scale: 1.02 }}
							whileTap={{ scale: 0.98 }}>
							<div className='flex items-center space-x-3'>
								<div className='p-2 rounded-full bg-dorkinians-yellow/20'>
									<BookOpenIcon className='w-5 h-5 text-dorkinians-yellow' />
								</div>
								<div className='flex-1'>
									<h3 className='text-lg font-semibold text-white mb-1'>Help</h3>
									<p className='text-sm text-gray-300'>Complete user guide and documentation</p>
								</div>
								<div className='text-dorkinians-yellow'>
									<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
										<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14' />
									</svg>
								</div>
							</div>
						</motion.a>
					</div>

					<div className='space-y-4'>
					{/* Site Navigation - Collapsible */}
					<motion.div
						className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200'
						whileHover={{ scale: 1.02 }}
						whileTap={{ scale: 0.98 }}>
						<div 
							className='flex items-center justify-between cursor-pointer'
							onClick={() => toggleCard("isSiteNavigationExpanded")}>
							<h2 className='text-lg font-semibold text-white'>Site Navigation</h2>
							<div className='text-dorkinians-yellow'>
								<svg
									className={`w-5 h-5 transition-transform ${expandedCards.isSiteNavigationExpanded ? "rotate-180" : ""}`}
									fill='none'
									stroke='currentColor'
									viewBox='0 0 24 24'>
									<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M19 9l-7 7-7-7' />
								</svg>
							</div>
						</div>
							{expandedCards.isSiteNavigationExpanded && (
								<div className='mt-4 space-y-2'>
									{navigationItems.map((item) => {
							const Icon = item.icon;
							return (
								<div key={item.id} className='space-y-2'>
								{/* Main Navigation Item */}
								<motion.button
									onClick={(e) => handleNavigationClick(e, item.id)}
									className='w-full p-3 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 text-left'
									whileHover={{ scale: 1.02 }}
									whileTap={{ scale: 0.98 }}>
										<div className='flex items-center space-x-3'>
											<div className='p-2 rounded-full bg-dorkinians-yellow/20'>
												<Icon className='w-4 h-4 text-dorkinians-yellow' />
											</div>
											<div className='flex-1'>
												<h3 className='text-sm font-semibold text-white'>{item.label}</h3>
											</div>
											<div className='text-dorkinians-yellow'>
												<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
													<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
												</svg>
											</div>
										</div>
									</motion.button>

									{/* Sub-pages */}
									{item.subPages.length > 0 && (
										<div className='space-y-2'>
										{item.subPages.map((subPage) => (
											<motion.button
												key={subPage.id}
												onClick={(e) => handleSubPageClick(e, item.id, subPage.id)}
												className='w-full p-3 rounded-lg bg-white/5 hover:bg-white/15 transition-all duration-200 text-left'
												whileHover={{ scale: 1.01 }}
												whileTap={{ scale: 0.99 }}>
													<div className='flex items-center justify-between'>
														<div className='flex items-center space-x-3'>
															<div className='w-2 h-2 rounded-full bg-dorkinians-yellow/60'></div>
															<span className='text-sm text-gray-300'>{subPage.label}</span>
														</div>
														<div className='text-dorkinians-yellow/60'>
															<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
																<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
															</svg>
														</div>
													</div>
												</motion.button>
											))}
										</div>
									)}
								</div>
							);
						})}
						</div>
					)}
					</motion.div>
					</div>
					</div>

					{/* Right Column */}
					<div className='space-y-4 mt-6 md:mt-0'>
						{/* App Information Section */}
						<div className='space-y-4'>
							<h2 className='text-xl font-semibold text-white mb-6'>App Information</h2>
							<div className='space-y-3'>
							{/* Version Release Details */}
							<motion.div
								className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 cursor-pointer'
								onClick={() => toggleCard("versionReleaseDetails")}
								whileHover={{ scale: 1.02 }}
								whileTap={{ scale: 0.98 }}>
								<div className='flex items-center justify-between'>
									<h3 className='text-lg font-semibold text-white'>Version Release Details</h3>
									<div className='text-dorkinians-yellow'>
										<svg
											className={`w-5 h-5 transition-transform ${expandedCards.versionReleaseDetails ? "rotate-180" : ""}`}
											fill='none'
											stroke='currentColor'
											viewBox='0 0 24 24'>
											<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M19 9l-7 7-7-7' />
										</svg>
									</div>
								</div>
								{expandedCards.versionReleaseDetails && (
									<div className='mt-3 pt-3 border-t border-white/20'>
										{/* Bundled with the build (lib/config-and-release/releaseNotes.ts), so it always matches this version. */}
										<div className='space-y-4' data-testid='release-notes-list'>
											{groupReleaseNotesByMajor().map((group) => (
												<section key={group.major} data-testid={`release-notes-major-${group.major}`}>
													<h4 className='text-sm font-semibold text-dorkinians-yellow mb-2'>Version {group.major}</h4>
													<ul className='list-disc pl-5 space-y-1.5 text-sm text-gray-300 marker:text-dorkinians-yellow/70'>
														{group.releases.map((r) => (
															<li key={r.version}>
																<span className='font-semibold text-white'>v{r.version}</span>
																<span className='text-gray-400'> – </span>
																{r.notes}
															</li>
														))}
													</ul>
												</section>
											))}
										</div>
									</div>
								)}
							</motion.div>

							{/* Updates To Come */}
							<motion.div
								className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 cursor-pointer'
								onClick={() => toggleCard("updatesToCome")}
								whileHover={{ scale: 1.02 }}
								whileTap={{ scale: 0.98 }}>
								<div className='flex items-center justify-between'>
									<h3 className='text-lg font-semibold text-white'>Updates To Come</h3>
									<div className='text-dorkinians-yellow'>
										<svg
											className={`w-5 h-5 transition-transform ${expandedCards.updatesToCome ? "rotate-180" : ""}`}
											fill='none'
											stroke='currentColor'
											viewBox='0 0 24 24'>
											<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M19 9l-7 7-7-7' />
										</svg>
									</div>
								</div>
								{expandedCards.updatesToCome && (
									<div className='mt-3 pt-3 border-t border-white/20'>
										{siteDetails?.updatesToCome ? (
											<p className='text-sm text-gray-300 whitespace-pre-wrap'>{siteDetails.updatesToCome}</p>
										) : (
											<p className='text-sm text-gray-400'>Loading...</p>
										)}
									</div>
								)}
							</motion.div>

							{/* Stat Limitations */}
							<motion.div
								className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 cursor-pointer'
								onClick={() => toggleCard("statLimitations")}
								whileHover={{ scale: 1.02 }}
								whileTap={{ scale: 0.98 }}>
								<div className='flex items-center justify-between'>
									<h3 className='text-lg font-semibold text-white'>Stat Limitations</h3>
									<div className='text-dorkinians-yellow'>
										<svg
											className={`w-5 h-5 transition-transform ${expandedCards.statLimitations ? "rotate-180" : ""}`}
											fill='none'
											stroke='currentColor'
											viewBox='0 0 24 24'>
											<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M19 9l-7 7-7-7' />
										</svg>
									</div>
								</div>
								{expandedCards.statLimitations && (
									<div className='mt-3 pt-3 border-t border-white/20'>
										{siteDetails?.statLimitations ? (
											<p className='text-sm text-gray-300 whitespace-pre-wrap'>{siteDetails.statLimitations}</p>
										) : (
											<p className='text-sm text-gray-400'>Loading...</p>
										)}
									</div>
								)}
							</motion.div>

							{/* Share Site */}
							<motion.button
								onClick={handleShareSite}
								className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 text-left'
								whileHover={{ scale: 1.02 }}
								whileTap={{ scale: 0.98 }}>
								<div className='flex items-center space-x-3'>
									<div className='p-2 rounded-full bg-dorkinians-yellow/20'>
										<ShareIcon className='w-5 h-5 text-dorkinians-yellow' />
									</div>
									<div className='flex-1'>
										<h3 className='text-lg font-semibold text-white mb-1'>Share Site</h3>
										<p className='text-sm text-gray-300'>{shareCopied ? 'Link copied to clipboard!' : 'Share this website with others'}</p>
									</div>
									<div className='text-dorkinians-yellow'>
										<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
											<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
										</svg>
									</div>
								</div>
							</motion.button>

							{/* Report Bug/Feature Request */}
							<motion.button
								onClick={() => setShowFeedbackModal(true)}
								className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 text-left'
								whileHover={{ scale: 1.02 }}
								whileTap={{ scale: 0.98 }}>
								<div className='flex items-center space-x-3'>
									<div className='p-2 rounded-full bg-dorkinians-yellow/20'>
										<BugAntIcon className='w-5 h-5 text-dorkinians-yellow' />
									</div>
									<div className='flex-1'>
										<h3 className='text-lg font-semibold text-white mb-1'>Report Bug / Request Feature</h3>
										<p className='text-sm text-gray-300'>Send feedback or report issues</p>
									</div>
									<div className='text-dorkinians-yellow'>
										<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
											<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
										</svg>
									</div>
								</div>
							</motion.button>

							{/* Data & Privacy */}
							<motion.button
								onClick={() => setShowDataPrivacyModal(true)}
								className='w-full p-4 rounded-lg bg-white/10 hover:bg-white/20 transition-all duration-200 text-left'
								whileHover={{ scale: 1.02 }}
								whileTap={{ scale: 0.98 }}>
								<div className='flex items-center space-x-3'>
									<div className='p-2 rounded-full bg-dorkinians-yellow/20'>
										<ShieldCheckIcon className='w-5 h-5 text-dorkinians-yellow' />
									</div>
									<div className='flex-1'>
										<h3 className='text-lg font-semibold text-white mb-1'>Data & Privacy</h3>
										<p className='text-sm text-gray-300'>Request data removal</p>
									</div>
									<div className='text-dorkinians-yellow'>
										<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
											<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
										</svg>
									</div>
								</div>
							</motion.button>
						</div>
					</div>

						{/* [COMMENTED OUT: Check for Updates Section] - Manual "Check for Updates" UI section */}
						{/* To re-enable: Uncomment this entire section and restore all related state variables, functions, and imports above */}
						{/* <div className='p-4 rounded-lg bg-white/10'>
							<div className='flex flex-col items-center space-y-3'>
								<div className='text-center'>
									<h3 className='text-lg font-semibold text-white mb-2'>Check for Updates</h3>
									<p className='text-sm text-gray-300'>Check if a new version is available</p>
								</div>
								<motion.button
									onClick={handleCheckForUpdate}
									disabled={isCheckingUpdate}
									className='CTA w-fit'
									whileHover={{ scale: 1.05 }}
									whileTap={{ scale: 0.95 }}>
									{isCheckingUpdate ? (
										<div className='flex items-center space-x-2'>
											<div className='w-4 h-4 border-2 border-dorkinians-green border-t-transparent rounded-full animate-spin'></div>
											<span>Checking...</span>
										</div>
									) : (
										<div className='flex items-center space-x-2'>
											<ArrowPathIcon className='w-4 h-4' />
											<span>Check</span>
										</div>
									)}
								</motion.button>
								{updateStatus === "No updates available" && (
									<div className='text-center'>
										<p className='text-sm text-gray-300'>{updateStatus}</p>
										{lastUpdateDate && (
											<p className='text-xs text-gray-400 mt-1'>
												Last version update was {formatLastUpdateDate(lastUpdateDate)}
											</p>
										)}
									</div>
								)}
								{updateStatus && updateStatus !== "No updates available" && (
									<p className='text-xs text-dorkinians-yellow'>{updateStatus}</p>
								)}
							</div>
						</div> */}

						{/* Database last updated - at bottom */}
						<div className='w-full p-4 rounded-lg bg-white/10'>
							<div className='flex items-center space-x-3'>
								<div className='p-2 rounded-full bg-dorkinians-yellow/20'>
									<ArrowPathIcon className='w-5 h-5 text-dorkinians-yellow' />
								</div>
								<div className='flex-1'>
									<h3 className='text-lg font-semibold text-white mb-1'>Database Last Updated</h3>
									<p className='text-sm text-gray-300'>{formatDate(siteDetails?.lastSeededStats || null)}</p>
									{(() => {
										const attempt = formatLastSeedAttempt(siteDetails);
										if (!attempt) return null;
										return (
											<p
												className={`text-sm mt-1 ${
													attempt.tone === "success" ? "text-green-300" : "text-red-300"
												}`}>
												{attempt.text}
											</p>
										);
									})()}
								</div>
							</div>
						</div>

						{/* Version Information */}
						<div className='text-center'>
							<p className='text-xs text-white'>Version {APP_VERSION}</p>
						</div>
					</div>
				</div>
			</div>
		</div>

			{/* [COMMENTED OUT: Check for Updates Section] - Update Toast render (only used by manual check section) */}
			{/* To re-enable: Uncomment this line and restore the showUpdateToast state variable and UpdateToast import */}
			{/* {showUpdateToast && <UpdateToast onClose={() => setShowUpdateToast(false)} />} */}

			{/* Modals */}
			<FeedbackModal isOpen={showFeedbackModal} onClose={() => setShowFeedbackModal(false)} />
			<DataPrivacyModal isOpen={showDataPrivacyModal} onClose={() => setShowDataPrivacyModal(false)} />
		</>
	);
}
