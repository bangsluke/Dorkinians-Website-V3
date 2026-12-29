"use client";

import { CabinetSketch, RoadsSketch, Sketch } from "@/components/skeletons/Sketches";
import { useState, useEffect } from "react";
import Reveal from "@/components/motion/Reveal";
import MilestoneRoads from "@/components/motion/MilestoneRoads";
import { CornerFlag, MoreThisWay, PixhamDrop, TrophyTurn } from "@/components/motion/scenes/clubinfo";
import { useMatchday } from "@/lib/motion/preference";
import Image from "next/image";
import { Listbox } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import Skeleton from "@/components/skeletons/Bone";
import { MilestonesTableSkeleton } from "@/components/skeletons";
import { appConfig, featureFlags } from "@/config-and-release/config";
import SquadPlayersModal from "./SquadPlayersModal";
import RecordsSection from "./RecordsSection";
import BadgeLeaderboardSection from "./BadgeLeaderboardSection";
import LazyWhenVisible from "@/components/perf/LazyWhenVisible";
import { log } from "@/lib/utils/logger";

interface MilestoneEntry {
	playerName: string;
	statType: string;
	milestone: number;
	currentValue: number;
	distanceFromMilestone: number;
	mostRecentMatchDate?: string;
}

type ClubAchievementType = "league" | "cup";

interface ClubAchievement {
	team: string;
	division: string;
	season: string;
	type?: ClubAchievementType;
	competition?: string;
	trophyNumber?: number;
}

function normalizeClubAchievement(raw: Record<string, unknown>): ClubAchievement {
	const type: ClubAchievementType = raw.type === "cup" ? "cup" : "league";
	return {
		team: String(raw.team ?? ""),
		division: String(raw.division ?? ""),
		season: String(raw.season ?? ""),
		type,
		competition: type === "cup" ? String(raw.competition ?? "") : undefined,
		trophyNumber: typeof raw.trophyNumber === "number" ? raw.trophyNumber : undefined,
	};
}


// Helper function to convert team key to display format
function formatTeamName(team: string): string {
	const teamMap: { [key: string]: string } = {
		"1s": "1st XI",
		"2s": "2nd XI",
		"3s": "3rd XI",
		"4s": "4th XI",
		"5s": "5th XI",
		"6s": "6th XI",
		"7s": "7th XI",
		"8s": "8th XI",
	};
	return teamMap[team] || team;
}

const PIXHAM = "https://www.google.com/maps?saddr=My+Location&daddr=Pixham+Lane+Sports+Ground,+72+B2038,+Dorking+RH4+1PQ";

function AchievementBox({ achievement, index = 0 }: { achievement: ClubAchievement; index?: number }) {
	const matchday = useMatchday();
	const [isModalOpen, setIsModalOpen] = useState(false);

	const teamName = formatTeamName(achievement.team);
	const achievementType = achievement.type ?? "league";
	const restOfText =
		achievementType === "cup"
			? `${achievement.competition ?? ""} Winners ${achievement.season}`
			: `${achievement.division} Champions ${achievement.season}`;
	const trophyPath = `/stat-icons/trophies/Trophy${achievement.trophyNumber || 1}.svg`;

	const handleClick = () => {
		setIsModalOpen(true);
	};

	const handleCloseModal = () => {
		setIsModalOpen(false);
	};

	return (
		<>
			<div className={`relative p-4 w-[164px] md:w-[196px] shrink-0 flex flex-col items-center ${matchday ? "mo-shelf" : ""}`} style={{ ["--i" as string]: index }}>
				{/* Trophy Icon */}
				<div className={`flex-shrink-0 ${matchday ? "mo-trophy mb-8" : "mb-3"}`}>
					<Image
						src={trophyPath}
						alt="Trophy"
						width={150}
						height={150}
						className='w-[120px] h-[120px] md:w-[160px] md:h-[160px] object-contain'
					/>
				</div>
				{/* Achievement Text */}
				<div className='w-full text-center'>
					<p className='text-white text-sm md:text-base leading-tight'>
						<span className='block font-bold'>{teamName}</span>
						<span className='block text-balance break-words'>{restOfText.slice(0, restOfText.length - achievement.season.length)}<span className='whitespace-nowrap'>{achievement.season}</span></span>
						<button
							onClick={handleClick}
							className='house-btn mt-2 text-xs text-dorkinians-yellow underline decoration-dorkinians-yellow decoration-2 hover:text-yellow-400 transition-colors cursor-pointer'
						>
							Show squad
						</button>
					</p>
				</div>
			</div>
			<SquadPlayersModal
				isOpen={isModalOpen}
				onClose={handleCloseModal}
				teamKey={achievement.team}
				teamDisplayName={teamName}
				season={achievement.season}
				division={achievement.division}
				achievementType={achievementType}
				competition={achievement.competition}
			/>
		</>
	);
}

export default function ClubInformation() {
	const [achieved, setAchieved] = useState<MilestoneEntry[]>([]);
	const [nearing, setNearing] = useState<MilestoneEntry[]>([]);
	const [closestToMilestone, setClosestToMilestone] = useState<MilestoneEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedFilter, setSelectedFilter] = useState<string>("Show all");
	const [achievements, setAchievements] = useState<ClubAchievement[]>([]);
	const [achievementsLoading, setAchievementsLoading] = useState(true);

	// Priority 1: Above fold on mobile - Club Achievements section
	// Stale-while-revalidate: Show cached data immediately, fetch fresh in background
	useEffect(() => {
		const CACHE_KEY = "club-achievements-cache";
		const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

		// Check cache first
		if (typeof window !== "undefined") {
			try {
				const cached = localStorage.getItem(CACHE_KEY);
				if (cached) {
					const { data, timestamp } = JSON.parse(cached);
					if (Date.now() - timestamp < CACHE_TTL) {
						// Use cached data immediately
						const trophyNumbers = [1, 2, 3, 4, 5];
						const shuffled = [...trophyNumbers].sort(() => Math.random() - 0.5);
						const achievementsWithTrophies = (data as Record<string, unknown>[]).map(
							(row: Record<string, unknown>, index: number) => ({
								...normalizeClubAchievement(row),
								trophyNumber: shuffled[index % 5],
							}),
						);
						setAchievements(achievementsWithTrophies);
						setAchievementsLoading(false);
					}
				}
			} catch (e) {
				// Cache read failed, continue to fetch
			}
		}

		const fetchAchievements = async () => {
			try {
				const response = await fetch("/api/club-achievements");
				if (response.ok) {
					const data = await response.json();
					const achievementsData = data.achievements || [];
					
					// Cache the data
					if (typeof window !== "undefined") {
						try {
							localStorage.setItem(CACHE_KEY, JSON.stringify({
								data: achievementsData,
								timestamp: Date.now(),
							}));
						} catch (e) {
							// Cache write failed, continue
						}
					}
					
					// Shuffle trophy numbers and assign to achievements
					const trophyNumbers = [1, 2, 3, 4, 5];
					const shuffled = [...trophyNumbers].sort(() => Math.random() - 0.5);
					
					const achievementsWithTrophies = (achievementsData as Record<string, unknown>[]).map(
						(row: Record<string, unknown>, index: number) => ({
							...normalizeClubAchievement(row),
							trophyNumber: shuffled[index % 5],
						}),
					);
					
					setAchievements(achievementsWithTrophies);
				} else {
					log("error", "Failed to fetch achievements");
				}
			} catch (error) {
				log("error", "Error fetching achievements:", error);
			} finally {
				setAchievementsLoading(false);
			}
		};

		// Always fetch fresh data in background (stale-while-revalidate)
		fetchAchievements();
	}, []);

	// Priority 2: Above fold on desktop - Milestones section
	// Stale-while-revalidate: Show cached data immediately, fetch fresh in background
	useEffect(() => {
		const CACHE_KEY = "milestones-cache";
		const CACHE_TTL = 60 * 60 * 1000; // 1 hour

		// Check cache first
		if (typeof window !== "undefined") {
			try {
				const cached = localStorage.getItem(CACHE_KEY);
				if (cached) {
					const { data, timestamp } = JSON.parse(cached);
					if (Date.now() - timestamp < CACHE_TTL) {
						// Use cached data immediately
						setAchieved(data.achieved || []);
						setNearing(data.nearing || []);
						setClosestToMilestone(data.closestToMilestone || []);
						setLoading(false);
					}
				}
			} catch (e) {
				// Cache read failed, continue to fetch
			}
		}

		const fetchMilestones = async () => {
			try {
				const response = await fetch("/api/milestones");
				if (response.ok) {
					const data = await response.json();
					
					// Cache the data
					if (typeof window !== "undefined") {
						try {
							localStorage.setItem(CACHE_KEY, JSON.stringify({
								data: {
									achieved: data.achieved || [],
									nearing: data.nearing || [],
									closestToMilestone: data.closestToMilestone || [],
								},
								timestamp: Date.now(),
							}));
						} catch (e) {
							// Cache write failed, continue
						}
					}
					
					setAchieved(data.achieved || []);
					setNearing(data.nearing || []);
					setClosestToMilestone(data.closestToMilestone || []);
					
					// Log closest players to milestones
					if (data.closestToMilestone && data.closestToMilestone.length > 0) {
						log("info", "Players closest to milestones (even outside window):", data.closestToMilestone);
					}
					
					// Debug logging for MoMs achieved milestones
					const allAchieved = data.achieved || [];
					const momsAchieved = allAchieved.filter((e: MilestoneEntry) => e.statType === "MoMs");
					log("info", "=== MoMs Achieved Milestones Debug ===");
					log("info", "Total achieved entries:", allAchieved.length);
					log("info", "MoMs achieved entries:", momsAchieved.length);
					if (momsAchieved.length > 0) {
						log("info", "MoMs Achieved milestones:", momsAchieved.map((e: MilestoneEntry) => ({
							player: e.playerName,
							milestone: e.milestone,
							value: e.currentValue,
							distance: e.distanceFromMilestone,
							mostRecentMatchDate: e.mostRecentMatchDate
						})));
					} else {
						log("info", "No MoMs achieved milestones found in API response");
						// Check if there are any MoMs entries in the raw achieved data before filtering
						log("info", "All achieved entries by stat type:", {
							MoMs: allAchieved.filter((e: MilestoneEntry) => e.statType === "MoMs").length,
							Goals: allAchieved.filter((e: MilestoneEntry) => e.statType === "Goals").length,
							Assists: allAchieved.filter((e: MilestoneEntry) => e.statType === "Assists").length,
							Apps: allAchieved.filter((e: MilestoneEntry) => e.statType === "Apps").length
						});
					}
					
				} else {
					log("error", "Failed to fetch milestones");
				}
			} catch (error) {
				log("error", "Error fetching milestones:", error);
			} finally {
				setLoading(false);
			}
		};

		// Defer milestones until idle so club-achievements wins the first network slot
		let idleId: number | undefined;
		let timeoutId: ReturnType<typeof setTimeout> | undefined;
		const schedule = (): void => {
			void fetchMilestones();
		};
		if (typeof requestIdleCallback !== "undefined") {
			idleId = requestIdleCallback(schedule, { timeout: 2000 });
		} else {
			timeoutId = setTimeout(schedule, 800);
		}
		return () => {
			if (idleId !== undefined && typeof cancelIdleCallback !== "undefined") {
				cancelIdleCallback(idleId);
			}
			if (timeoutId !== undefined) {
				clearTimeout(timeoutId);
			}
		};
	}, []);

	// Filter milestones based on selected filter
	// "Show all": top 5 globally (already sorted by milestone, then proximity)
	// Single stat type: top 5 for that stat type
	const matchday = useMatchday();
	const filteredAchieved = selectedFilter === "Show all" 
		? achieved.slice(0, 5)
		: achieved.filter(entry => entry.statType === selectedFilter).slice(0, 5);
	
	const filteredNearing = selectedFilter === "Show all" 
		? nearing.slice(0, 5)
		: nearing.filter(entry => entry.statType === selectedFilter).slice(0, 5);

	return (
		<div
			className='w-full overflow-y-auto px-3 py-2 pb-6 md:px-4 md:py-4 lg:px-6'
			style={{ WebkitOverflowScrolling: "touch" }}>
			<h2 className='page-title text-xl md:text-2xl font-bold text-dorkinians-yellow mb-4 text-center'>Club Information</h2>

			<div className='lg:grid lg:grid-cols-2 lg:items-start lg:gap-6'>
				<div data-testid='club-information-left-column' className='min-w-0 space-y-8'>
					{/* Info Section */}
					<div data-depth>
						<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4 text-center lg:text-left'>Club Details</h3>
						{matchday ? (
							<CornerFlag
								facts={[
									["Founded", "1930"],
									["Ground", "Pixham Lane"],
									["Town", "Dorking, RH4 1PQ"],
								]}
							/>
						) : null}
						<p className='text-sm md:text-base text-white mb-4 text-center lg:text-left'>
							Formed in 1930, Dorkinian F.C. is the greatest football club in the world, dominating Surrey football from youth to senior level.
						</p>
						{matchday ? (
							<PixhamDrop href={PIXHAM} />
						) : (
						<div className='flex justify-center items-center'>
							<a
								href={PIXHAM}
								target='_blank'
								rel='noopener noreferrer'
								className='inline-flex items-center gap-2 text-white hover:text-dorkinians-yellow underline underline-offset-2 transition-colors text-sm md:text-base'>
								<Image src='/icons/googlemaps.svg' alt='' width={24} height={24} className='shrink-0 h-6 w-6' aria-hidden />
								Navigate to Pixham
							</a>
						</div>
						)}
					</div>

					{/* Club Achievements Section */}
					<div data-depth>
						<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Club Achievements</h3>
				{achievementsLoading ? (
					<Sketch as={<CabinetSketch />} old={<div className='flex overflow-x-auto gap-1 pb-2'>
						{[1, 2, 3].map((i) => (
							<div key={i} className='flex-shrink-0 min-w-[140px] flex flex-col items-center p-4'>
								<div className='mb-3 flex-shrink-0'>
									<Image
										src="/stat-icons/trophies/Trophy1.svg"
										alt="Trophy"
										width={150}
										height={150}
										className='w-[120px] h-[120px] md:w-[160px] md:h-[160px] object-contain opacity-30'
									/>
								</div>
								<Skeleton height={20} width={120} className='mb-2' />
								<Skeleton height={20} width={100} />
							</div>
						))}
					</div>} />
				) : achievements.length > 0 ? (
					<MoreThisWay label='trophies'>
					<Reveal playKey='trophy-cabinet' length={3000} className={matchday ? "mo-cabinet flex overflow-x-auto" : "flex overflow-x-auto gap-1 pb-2"} style={{ WebkitOverflowScrolling: 'touch' }}>
						{matchday ? <TrophyTurn /> : null}
						{achievements.map((achievement, index) => (
							<AchievementBox
								key={`${achievement.team}-${achievement.season}-${achievement.type ?? "league"}-${achievement.competition ?? ""}-${index}`}
								achievement={achievement}
								index={index}
							/>
						))}
					</Reveal>
					</MoreThisWay>
				) : (
					<p className='text-sm text-gray-400 text-center py-4'>No league or cup trophies to display</p>
				)}
					</div>

					{/* Milestones Section - left column below Club Achievements */}
					<div>
				<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Milestones</h3>
				
				{/* Filter Dropdown */}
				<div className='mb-4'>
					{loading ? (
						<div className='w-[60%] md:w-full md:max-w-xs mx-auto'>
							<Skeleton height={matchday ? 44 : 40} className='rounded-md' />
						</div>
					) : (
						<Listbox value={selectedFilter} onChange={setSelectedFilter}>
							<div className='relative w-[60%] md:w-full md:max-w-xs mx-auto'>
								<Listbox.Button
									data-testid="milestones-filter"
									className='relative w-full cursor-default dark-dropdown py-2 pl-4 pr-10 text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-sm md:text-base'>
									<span className='block truncate text-white'>
										{selectedFilter}
									</span>
									<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
										<ChevronUpDownIcon className='h-5 w-5 text-yellow-300' aria-hidden='true' />
									</span>
								</Listbox.Button>
								<Listbox.Options className='absolute z-[9999] mt-1 max-h-60 w-full overflow-auto dark-dropdown py-1 text-sm md:text-base shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none'>
									{["Show all", "Apps", "MoMs", "Goals", "Assists"].map((option) => (
										<Listbox.Option
											key={option}
											className={({ active }) =>
												`relative cursor-default select-none dark-dropdown-option ${active ? "hover:bg-yellow-400/10 text-yellow-300" : "text-white"}`
											}
											value={option}>
											{({ selected }) => (
												<span className={`block truncate ${selected ? "font-medium" : "font-normal"}`}>
													{option}
												</span>
											)}
										</Listbox.Option>
									))}
								</Listbox.Options>
							</div>
						</Listbox>
					)}
				</div>

				{/* Milestones Achieved Section */}
				<div className='mb-8'>
					<h4 className='sub-title text-base md:text-lg font-bold text-white mb-4'>Milestones Achieved</h4>
				{(loading || appConfig.forceSkeletonView) ? (
					<Sketch as={<RoadsSketch />} old={<MilestonesTableSkeleton />} />
				) : filteredAchieved.length > 0 && matchday ? (
					<MilestoneRoads entries={filteredAchieved} reached />
				) : filteredAchieved.length > 0 ? (
					<div className='overflow-x-auto overflow-y-auto max-h-96'>
						<table className='w-full text-white'>
							<thead>
								<tr className='border-b-2 border-dorkinians-yellow'>
									<th className='text-left py-2 px-2 text-xs md:text-sm'>Player Name</th>
									<th className='text-center py-2 px-2 text-xs md:text-sm'>Milestone</th>
									<th className='text-center py-2 px-2 text-xs md:text-sm'>Value</th>
								</tr>
							</thead>
							<tbody>
								{filteredAchieved.map((entry, index) => {
									const isLastRow = index === filteredAchieved.length - 1;
									return (
										<tr
											key={`${entry.playerName}-${entry.statType}-${entry.milestone}-${index}`}
											className={`hover:bg-gray-800 transition-colors ${isLastRow ? '' : 'border-b border-green-500'}`}
											style={{
												background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05))',
											}}
										>
											<td className='py-2 px-2 text-xs md:text-sm'>{entry.playerName}</td>
											<td className='py-2 px-2 text-center text-xs md:text-sm font-bold'>{entry.milestone} {entry.statType}</td>
											<td className='py-2 px-2 text-center text-xs md:text-sm font-bold'>{entry.currentValue} {entry.statType}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				) : (
					<p className='text-sm text-gray-400 text-center py-4'>No recent milestone achievements to display</p>
				)}
			</div>

				{/* Nearing Milestones Section */}
				<div className='mb-8'>
					<h4 className='sub-title text-base md:text-lg font-bold text-white mb-4'>Nearing Milestones</h4>
				{(loading || appConfig.forceSkeletonView) ? (
					<Sketch as={<RoadsSketch />} old={<MilestonesTableSkeleton />} />
				) : filteredNearing.length > 0 && matchday ? (
					<MilestoneRoads entries={filteredNearing} />
				) : filteredNearing.length > 0 ? (
					<div className='overflow-x-auto overflow-y-auto max-h-96'>
						<table className='w-full text-white'>
							<thead>
								<tr className='border-b-2 border-dorkinians-yellow'>
									<th className='text-left py-2 px-2 text-xs md:text-sm'>Player Name</th>
									<th className='text-center py-2 px-2 text-xs md:text-sm'>Milestone</th>
									<th className='text-center py-2 px-2 text-xs md:text-sm'>Value</th>
								</tr>
							</thead>
							<tbody>
								{filteredNearing.map((entry, index) => {
									const isLastRow = index === filteredNearing.length - 1;
									return (
										<tr
											key={`${entry.playerName}-${entry.statType}-${entry.milestone}-${index}`}
											className={`hover:bg-gray-800 transition-colors ${isLastRow ? '' : 'border-b border-green-500'}`}
											style={{
												background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05))',
											}}
										>
											<td className='py-2 px-2 text-xs md:text-sm'>{entry.playerName}</td>
											<td className='py-2 px-2 text-center text-xs md:text-sm font-bold'>{entry.milestone} {entry.statType}</td>
											<td className='py-2 px-2 text-center text-xs md:text-sm font-bold'>{entry.currentValue} {entry.statType}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				) : (
					<p className='text-sm text-gray-400 text-center py-4'>No players nearing milestones</p>
				)}
				</div>
					</div>
				</div>

				{/* lg+: fill its grid column like the left one, so both columns are equal (CI1). */}
				<div className='min-w-0 space-y-8 mt-8 lg:mt-0 w-full md:max-w-2xl md:mx-auto lg:max-w-none px-2 md:px-4'>
					{featureFlags.achievementBadges ? (
						<LazyWhenVisible rootMargin='0px' className='min-h-[180px]'>
							<BadgeLeaderboardSection />
						</LazyWhenVisible>
					) : null}
					{featureFlags.clubInfoRecords ? <RecordsSection /> : null}
				</div>
			</div>
		</div>
	);
}
