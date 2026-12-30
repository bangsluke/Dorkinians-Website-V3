"use client";

import { motion, AnimatePresence } from "framer-motion";
import { XMarkIcon } from "@heroicons/react/24/outline";
import ShareStatsButton from "./share/ShareStatsButton";
import { preloadStatsSubPages } from "./statsSubPages";
import { useNavigationStore, type StatsSubPage } from "@/lib/stores/navigation";
import { useComparisonView } from "@/lib/stats/comparisonView";
import { useState, useEffect, useMemo } from "react";
import Unfold from "@/components/motion/Unfold";
import { SectionIcon } from "@/components/motion/scenes/panels";
import { useMatchday } from "@/lib/motion/preference";
import Button from "@/components/ui/Button";
import { featureFlags } from "@/config-and-release/config";

interface StatsNavigationMenuProps {
	isOpen: boolean;
	onClose: () => void;
}

const statsNavigationItems = [
	{
		id: "player-stats" as StatsSubPage,
		label: "Player Stats",
		sections: [
			{ id: "key-performance-stats", label: "Key Performance Stats" },
			{ id: "form-section", label: "Form" },
			{ id: "seasonal-performance", label: "Seasonal Performance" },
			{ id: "team-performance", label: "Team Performance" },
			{ id: "positional-stats", label: "Positional Stats" },
			{ id: "match-results", label: "Match Results" },
			{ id: "starting-impact", label: "Starting Impact" },
			{ id: "game-details", label: "Game Details" },
			{ id: "monthly-performance", label: "Monthly Performance" },
			{ id: "partnerships-section", label: "Partnerships" },
			{ id: "impact-section", label: "Impact" },
			{ id: "defensive-record", label: "Defensive Record" },
			{ id: "distance-travelled", label: "Distance Travelled" },
			{ id: "opposition-locations", label: "Opposition Locations" },
			{ id: "opposition-performance", label: "Opposition Performance" },
			{ id: "fantasy-points", label: "Fantasy Points" },
			{ id: "penalty-stats", label: "Penalty Stats" },
			{ id: "minutes-per-stats", label: "Minutes per Stats" },
			{ id: "player-recordings", label: "Player Recordings" },
			{ id: "all-games", label: "All Games" },
			{ id: "streaks-section", label: "Streaks" },
			{ id: "captaincies-awards-and-achievements", label: "Captaincies, Awards and Achievements" },
		],
	},
	{
		id: "team-stats" as StatsSubPage,
		label: "Team Stats",
		sections: [
			{ id: "team-key-performance-stats", label: "Key Performance Stats" },
			{ id: "team-recent-games", label: "Recent Form" },
			{ id: "team-seasonal-performance", label: "Seasonal Performance" },
			{ id: "team-match-results", label: "Match Results" },
			{ id: "team-formation-breakdown", label: "Formations Used" },
			{ id: "team-goals-scored-conceded", label: "Goals Scored vs Conceded" },
			{ id: "team-home-away-performance", label: "Home vs Away Performance" },
			{ id: "team-key-team-stats", label: "Key Team Stats" },
			{ id: "team-top-players", label: "Top Players" },
			{ id: "team-unique-player-stats", label: "Unique Player Stats" },
			{ id: "team-recordings", label: "Team Recordings" },
			{ id: "team-streaks-section", label: "Streaks" },
			{ id: "team-streak-leaders", label: "Team Streaks" },
			{ id: "team-best-season-finish", label: "Best Season Finish" },
		],
	},
	{
		id: "club-stats" as StatsSubPage,
		label: "Club Stats",
		sections: [
			{ id: "club-key-performance-stats", label: "Key Performance Stats" },
			{ id: "club-team-comparison", label: "Team Comparison" },
			{ id: "club-seasonal-performance", label: "Seasonal Performance" },
			{ id: "club-match-results", label: "Match Results" },
			{ id: "club-game-details", label: "Game Details" },
			{ id: "club-goals-scored-conceded", label: "Goals Scored vs Conceded" },
			{ id: "club-home-away-performance", label: "Home vs Away Performance" },
			{ id: "club-big-club-numbers", label: "Big Club Numbers" },
			{ id: "club-other-club-stats", label: "Other Club Stats" },
			{ id: "club-top-players", label: "Top Players" },
			{ id: "club-player-distribution", label: "Player Distribution" },
			{ id: "club-player-tenure", label: "Player Tenure" },
			{ id: "club-stats-distribution", label: "Stats Distribution" },
			{ id: "club-top-partnerships", label: "Top Partnerships" },
			{ id: "club-unique-player-stats", label: "Unique Player Stats" },
			{ id: "club-recordings", label: "Club Recordings" },
			{ id: "club-streak-leaders", label: "Club Streaks" },
		],
	},
	{
		id: "comparison" as StatsSubPage,
		label: "Comparison",
		sections: [
			{ id: "comparison-radar-chart", label: "Radar Chart" },
			{ id: "comparison-full-comparison", label: "Full Comparison" },
		],
	},
];

export default function StatsNavigationMenu({ isOpen, onClose }: StatsNavigationMenuProps) {
	const { setStatsSubPage, currentStatsSubPage, setDataTableMode, cachedPlayerData, selectedPlayer } = useNavigationStore();

	const navigationPages = useMemo(() => {
		const f = featureFlags;
		const impactDelta = cachedPlayerData?.playerData?.impactDelta;
		const hasPositiveImpact =
			impactDelta != null && typeof impactDelta === "number" && !Number.isNaN(impactDelta) && impactDelta > 0;
		return statsNavigationItems.map((page) => {
			if (page.id === "player-stats") {
				return {
					...page,
					sections: page.sections.filter((s) => {
						if (s.id === "form-section" && !f.playerStatsForm) return false;
						if (s.id === "streaks-section" && !f.playerStatsStreaks) return false;
						if (s.id === "starting-impact" && !f.playerStatsStartingImpact) return false;
						if (s.id === "partnerships-section" && !f.playerStatsPartnerships) return false;
						if (s.id === "impact-section" && (!f.playerStatsImpact || !hasPositiveImpact)) return false;
						if (s.id === "player-recordings" && !f.playerStatsPlayerRecordings) return false;
						return true;
					}),
				};
			}
			if (page.id === "team-stats") {
				const filtered = page.sections.filter((s) => {
					if (s.id === "team-formation-breakdown" && !f.teamStatsFormationsUsed) return false;
					if (s.id === "team-recordings" && !f.teamStatsTeamRecordings) return false;
					if (s.id === "team-streaks-section" && !f.teamStatsXiStreakCards) return false;
					if (s.id === "team-streak-leaders" && !f.teamStatsStreakAndForm) return false;
					return true;
				});
				return { ...page, sections: filtered };
			}
			if (page.id === "club-stats") {
				return {
					...page,
					sections: page.sections.filter((s) => {
						if (s.id === "club-recordings" && !f.clubStatsClubRecordings) return false;
						if (s.id === "club-streak-leaders" && !f.clubStatsLongestActiveStreaks) return false;
						if (s.id === "club-top-partnerships" && !f.clubStatsTopPartnerships) return false;
						return true;
					}),
				};
			}
			return page;
		});
	}, [cachedPlayerData?.playerData?.impactDelta]);
	const matchday = useMatchday();
	// Initialize with only the current page expanded
	const [expandedPages, setExpandedPages] = useState<Record<string, boolean>>(() => {
		const initial: Record<string, boolean> = {
			"player-stats": false,
			"team-stats": false,
			"club-stats": false,
			"comparison": false,
		};
		// Expand the current page's section by default
		if (currentStatsSubPage) {
			initial[currentStatsSubPage] = true;
		}
		return initial;
	});

	// Load the sub-pages' code when the menu opens; their data loads when one is chosen
	useEffect(() => {
		if (isOpen) preloadStatsSubPages();
	}, [isOpen]);

	// Sync expansion state with current page when menu opens or page changes
	useEffect(() => {
		if (isOpen && currentStatsSubPage) {
			setExpandedPages({
				"player-stats": currentStatsSubPage === "player-stats",
				"team-stats": currentStatsSubPage === "team-stats",
				"club-stats": currentStatsSubPage === "club-stats",
				"comparison": currentStatsSubPage === "comparison",
			});
		}
	}, [isOpen, currentStatsSubPage]);

	const togglePage = (pageId: string) => {
		setExpandedPages((prev) => ({
			...prev,
			[pageId]: !prev[pageId],
		}));
	};

	const handleSectionClick = (pageId: StatsSubPage, sectionId?: string, isDataTable?: boolean) => {
		// Handle data table mode
		if (isDataTable) {
			setDataTableMode(true);
			setStatsSubPage(pageId);
			onClose();
			return;
		}
		
		setDataTableMode(false);
		setStatsSubPage(pageId);
		onClose();
		if (sectionId === "comparison-radar-chart") useComparisonView.getState().show("Radar");
		if (sectionId === "comparison-full-comparison") useComparisonView.getState().show("Scorecard");

		// Scroll to section if provided - the scrollToSection function will handle waiting
		if (sectionId) {
			scrollToSection(sectionId);
		}
	};

	// Helper function to wait for element to appear in DOM with exponential backoff
	const waitForElement = (sectionId: string, timeout: number = 10000): Promise<HTMLElement> => {
		return new Promise((resolve, reject) => {
			const startTime = Date.now();
			let attempt = 0;
			const delays = [100, 150, 200, 300, 500]; // Exponential backoff delays
			
			const checkElement = () => {
				const element = document.getElementById(sectionId);
				
				if (element) {
					resolve(element);
					return;
				}
				
				// Check if timeout exceeded
				if (Date.now() - startTime >= timeout) {
					reject(new Error(`Element with id "${sectionId}" not found within ${timeout}ms`));
					return;
				}
				
				// Calculate next delay (use max delay after exhausting delays array)
				const delay = delays[Math.min(attempt, delays.length - 1)];
				attempt++;
				
				// Schedule next check
				setTimeout(() => {
					requestAnimationFrame(checkElement);
				}, delay);
			};
			
			// Start checking
			requestAnimationFrame(checkElement);
		});
	};

	const scrollToSection = async (sectionId: string) => {
		try {
			// Wait for element to appear in DOM
			const element = await waitForElement(sectionId);

			// Find the scrollable container that contains the element
			const findScrollableContainer = (el: HTMLElement): HTMLElement | null => {
				let current: HTMLElement | null = el;
				while (current && current !== document.body) {
					const style = window.getComputedStyle(current);
					const overflowY = style.overflowY;
					const overflowX = style.overflowX;
					
					// Check if this element is scrollable
					if ((overflowY === 'auto' || overflowY === 'scroll') && 
						current.scrollHeight > current.clientHeight) {
						return current;
					}
					
					current = current.parentElement;
				}
				return null;
			};

			const scrollableContainer = findScrollableContainer(element) as HTMLElement | null;

			// iOS detection for smooth scroll compatibility
			const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
				(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

			// Calculate offset for fixed headers and navigation
			const offset = 10;

			if (scrollableContainer) {
				// Scroll within the container
				const containerRect = scrollableContainer.getBoundingClientRect();
				const elementRect = element.getBoundingClientRect();
				
				// Calculate position relative to container
				const scrollTop = scrollableContainer.scrollTop;
				const elementTop = elementRect.top - containerRect.top + scrollTop;
				const targetPosition = Math.max(0, elementTop - offset);

				if (isIOS) {
					// Manual smooth scroll for iOS
					const start = scrollableContainer.scrollTop;
					const distance = targetPosition - start;
					const duration = 600;
					let startTime: number | null = null;
					
					const animateScroll = (currentTime: number) => {
						if (startTime === null) startTime = currentTime;
						const timeElapsed = currentTime - startTime;
						const progress = Math.min(timeElapsed / duration, 1);
						// Easing function (ease-in-out)
						const ease = progress < 0.5 
							? 2 * progress * progress 
							: 1 - Math.pow(-2 * progress + 2, 2) / 2;
						
						scrollableContainer.scrollTop = start + distance * ease;
						
						if (timeElapsed < duration) {
							requestAnimationFrame(animateScroll);
						}
					};
					requestAnimationFrame(animateScroll);
				} else {
					// Use native smooth scroll for non-iOS
					scrollableContainer.scrollTo({
						top: targetPosition,
						behavior: 'smooth'
					});
				}
			} else {
				// Fallback to window scroll if no container found
				const elementPosition = element.getBoundingClientRect().top + window.scrollY;
				const offsetPosition = Math.max(0, elementPosition - offset);
				
				if (isIOS) {
					// Manual smooth scroll for iOS window
					const start = window.scrollY;
					const distance = offsetPosition - start;
					const duration = 600;
					let startTime: number | null = null;
					
					const animateScroll = (currentTime: number) => {
						if (startTime === null) startTime = currentTime;
						const timeElapsed = currentTime - startTime;
						const progress = Math.min(timeElapsed / duration, 1);
						const ease = progress < 0.5 
							? 2 * progress * progress 
							: 1 - Math.pow(-2 * progress + 2, 2) / 2;
						
						window.scrollTo(0, start + distance * ease);
						
						if (timeElapsed < duration) {
							requestAnimationFrame(animateScroll);
						}
					};
					requestAnimationFrame(animateScroll);
				} else {
					window.scrollTo({
						top: offsetPosition,
						behavior: 'smooth'
					});
				}
			}
		} catch (error) {
			// Element not found - log warning but don't crash
			console.warn(`[StatsNavigationMenu] Could not scroll to section "${sectionId}":`, error);
		}
	};

	if (!isOpen) return null;

	return (
		<AnimatePresence>
			{isOpen && (
				<>
					{/* Backdrop */}
					<motion.div
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						onClick={onClose}
						className='pop-scrim fixed inset-0 bg-black z-50'
					/>

					{/* Menu */}
					<motion.div
						initial={{ x: "-100%" }}
						animate={{ x: 0 }}
						exit={{ x: "-100%" }}
						transition={{ type: "spring", stiffness: 300, damping: 30 }}
						className='fixed left-0 top-0 bottom-0 w-full max-w-md z-50 flex flex-col'
						style={{ backgroundColor: '#0f0f0f' }}
					>
						<div className='flex-1 overflow-y-auto p-4 md:p-6 pb-24'>
							{/* Header */}
							<div className='flex items-center justify-between mb-6'>
								<h2 className='pop-title text-2xl font-bold text-[var(--color-text-primary)]'>Stats Navigation</h2>
								<motion.div
									whileHover={{ scale: 1.1 }}
									whileTap={{ scale: 0.9 }}>
									<Button
										variant="icon"
										onClick={onClose}
										title='Close menu'
										aria-label='Close stats navigation menu'
										icon={<XMarkIcon className='w-6 h-6 text-[var(--color-text-primary)]' />} />
								</motion.div>
							</div>

							{/* Navigation Items */}
							<div className='space-y-4'>
								{navigationPages.map((item) => {
									const isExpanded = expandedPages[item.id];
									const hasSections = item.sections.length > 0;
									const isActive = currentStatsSubPage === item.id;

									return (
										<div key={item.id} className='space-y-2'>
											{/* Main Page Button */}
											<motion.div
												whileHover={{ scale: 1.02 }}
												whileTap={{ scale: 0.98 }}>
												<button
													data-testid={`stats-nav-menu-${item.id}`}
													onClick={() => {
														if (hasSections) {
															togglePage(item.id);
														} else {
															handleSectionClick(item.id);
														}
													}}
													className={`w-full p-3 text-left rounded-2xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${
														isActive && isExpanded 
															? "bg-[var(--color-surface-elevated)] ring-2 ring-dorkinians-yellow" 
															: "bg-[var(--color-surface)] hover:bg-[var(--color-surface-elevated)]"
													}`}>
													<div className='flex items-center justify-between'>
														<h3 className='text-lg font-semibold text-[var(--color-text-primary)]'>{item.label}</h3>
														{hasSections && (
															<div className='text-dorkinians-yellow-text'>
																<svg
																	className={`w-5 h-5 transition-transform ${isExpanded ? "rotate-180" : ""}`}
																	fill='none'
																	stroke='currentColor'
																	viewBox='0 0 24 24'>
																	<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M19 9l-7 7-7-7' />
																</svg>
															</div>
														)}
													</div>
												</button>
											</motion.div>

											{/* Sections - Nested with proper indentation */}
											<Unfold open={Boolean(hasSections && isExpanded)}>
												<div className='space-y-1 pl-4'>
													{item.sections.map((section, index) => (
														<motion.div
															key={section.id}
															whileHover={{ scale: 1.01 }}
															whileTap={{ scale: 0.99 }}>
															<button
																onClick={() => handleSectionClick(item.id, section.id, (section as any).isDataTable)}
																className='w-full p-3 bg-[var(--color-border-subtle)] hover:bg-[var(--color-surface-elevated)] text-left rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'>
																<div className='flex items-center justify-between'>
																	<div className='flex items-center space-x-3'>
																		{matchday ? <SectionIcon section={section.id} index={index} /> : <div className='w-2 h-2 rounded-full bg-dorkinians-yellow flex-shrink-0'></div>}
																		<span className='text-sm text-[var(--color-text-primary)]'>{section.label}</span>
																	</div>
																	<div className='text-dorkinians-yellow-text flex-shrink-0'>
																		<svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
																			<path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
																		</svg>
																	</div>
																</div>
															</button>
														</motion.div>
													))}
												</div>
											</Unfold>
										</div>
									);
								})}
							</div>
						</div>
						
						{/* Share and Close Buttons at Bottom - Always Visible */}
						<div className='flex-shrink-0 flex items-center justify-center gap-3 p-4 border-t border-[var(--color-border)]' style={{ backgroundColor: 'var(--color-background)' }}>
							{selectedPlayer && (
								<ShareStatsButton
									name={selectedPlayer}
									testId='share-stats-button-menu'
									onOpen={onClose}
								/>
							)}
							<motion.div
								whileHover={{ scale: 1.02 }}
								whileTap={{ scale: 0.98 }}>
								<Button
									variant="secondary"
									size="sm"
									className='min-h-[44px]'
									onClick={onClose}>
									Close
								</Button>
							</motion.div>
						</div>
					</motion.div>
				</>
			)}
		</AnimatePresence>
	);
}

