"use client";

import { useMemo } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { useNavigationStore, type PlayerFilters, type StatsSubPage } from "@/lib/stores/navigation";
import { statsPageConfig } from "@/config-and-release/config";
import { useMatchday } from "@/lib/motion/preference";
import { getActiveFilters, type ActiveFilter } from "@/lib/utils/filterUtils";

interface FilterPillsProps {
	playerFilters: PlayerFilters;
	filterData?: {
		seasons: Array<{ season: string; startDate: string; endDate: string }>;
		teams: Array<{ name: string }>;
		opposition: Array<{ name: string }>;
		competitions: Array<{ name: string; type: string }>;
	};
	currentStatsSubPage: StatsSubPage;
}

export default function FilterPills({ playerFilters, filterData, currentStatsSubPage }: FilterPillsProps) {
	const {
		removeTimeRangeFilter,
		removeTeamFilter,
		removeLocationFilter,
		removeOppositionFilter,
		removeCompetitionTypeFilter,
		removeCompetitionSearchFilter,
		removeResultFilter,
		removePositionFilter,
	} = useNavigationStore();

	const pillColour = useMatchday() ? "bg-dorkinians-yellow font-semibold" : "bg-white";

	// Get available filters for current page
	const availableFilters = useMemo(() => {
		const config = statsPageConfig[currentStatsSubPage];
		return config?.availableFilters ? [...config.availableFilters] : [];
	}, [currentStatsSubPage]);

	// Get active filters and expand multi-value filters into individual pills
	const filterPills = useMemo(() => {
		if (!playerFilters) return [];

		// Map filter keys to available filter names
		const keyMap: Record<string, string> = {
			timeRange: "timeRange",
			teams: "team",
			location: "location",
			opposition: "opposition",
			competition: "competition",
			result: "result",
			position: "position",
		};

		// Expand multi-value filters into individual pills
		const expandedPills: Array<ActiveFilter & { onRemove: () => void }> = [];

		// Teams filter - only show when not all teams are selected
		if (availableFilters.includes("team") && playerFilters.teams?.length > 0 && filterData?.teams) {
			const allTeamsCount = filterData.teams.length;
			const selectedTeamsCount = playerFilters.teams.length;
			// Only show pills if not all teams are selected
			if (selectedTeamsCount < allTeamsCount) {
				playerFilters.teams.forEach((team) => {
					expandedPills.push({
						key: `team-${team}`,
						label: "Team",
						value: team,
						removeKey: "team",
						onRemove: () => removeTeamFilter(team),
					});
				});
			}
		}

		// Location filter
		if (availableFilters.includes("location") && playerFilters.location?.length > 0 && playerFilters.location.length < 2) {
			playerFilters.location.forEach((location) => {
				expandedPills.push({
					key: `location-${location}`,
					label: "Location",
					value: location,
					removeKey: "location",
					onRemove: () => removeLocationFilter(location),
				});
			});
		}

		// Result filter
		if (availableFilters.includes("result") && playerFilters.result?.length > 0 && playerFilters.result.length < 3) {
			playerFilters.result.forEach((result) => {
				expandedPills.push({
					key: `result-${result}`,
					label: "Result",
					value: result,
					removeKey: "result",
					onRemove: () => removeResultFilter(result),
				});
			});
		}

		// Position filter - only show when not all positions are selected
		if (availableFilters.includes("position") && playerFilters.position?.length > 0) {
			const allPositionsCount = 4; // GK, DEF, MID, FWD
			const selectedPositionsCount = playerFilters.position.length;
			// Only show pills if not all positions are selected
			if (selectedPositionsCount < allPositionsCount) {
				playerFilters.position.forEach((position) => {
					expandedPills.push({
						key: `position-${position}`,
						label: "Position",
						value: position,
						removeKey: "position",
						onRemove: () => removePositionFilter(position),
					});
				});
			}
		}

		// Competition filter
		if (availableFilters.includes("competition") && playerFilters.competition) {
			const competitionMode = playerFilters.competition.mode ?? "types";
			
			// Only show competition type pills if mode is "types" and they differ from default
			if (competitionMode === "types") {
				const isDefaultCompetitionTypes = 
					playerFilters.competition.types?.length === 3 &&
					playerFilters.competition.types.includes("League") &&
					playerFilters.competition.types.includes("Cup") &&
					playerFilters.competition.types.includes("Friendly");
				
				if (playerFilters.competition.types?.length > 0 && playerFilters.competition.types.length < 3 && !isDefaultCompetitionTypes) {
					playerFilters.competition.types.forEach((type) => {
						expandedPills.push({
							key: `competition-type-${type}`,
							label: "Competition",
							value: type,
							removeKey: "competition",
							onRemove: () => removeCompetitionTypeFilter(type),
						});
					});
				}
			}
			
			// Only show competition search pill if mode is "individual" and searchTerm exists
			if (competitionMode === "individual" && playerFilters.competition.searchTerm !== "") {
				expandedPills.push({
					key: "competition-search",
					label: "Competition",
					value: playerFilters.competition.searchTerm,
					removeKey: "competition",
					onRemove: () => removeCompetitionSearchFilter(),
				});
			}
		}

		// Get active filters for single-value filters
		const activeFilters = getActiveFilters(playerFilters, filterData);
		activeFilters.forEach((filter) => {
			if (filter.key === "timeRange" && availableFilters.includes("timeRange")) {
				expandedPills.push({
					...filter,
					onRemove: () => removeTimeRangeFilter(),
				});
			} else if (filter.key === "opposition" && availableFilters.includes("opposition")) {
				expandedPills.push({
					...filter,
					onRemove: () => removeOppositionFilter(),
				});
			}
		});

		return expandedPills;
	}, [playerFilters, filterData, availableFilters, removeTimeRangeFilter, removeTeamFilter, removeLocationFilter, removeOppositionFilter, removeCompetitionTypeFilter, removeCompetitionSearchFilter, removeResultFilter, removePositionFilter]);

	// Group pills by label (category) and combine same-category pills
	const groupedPills = useMemo(() => {
		const grouped: Record<string, Array<ActiveFilter & { onRemove: () => void }>> = {};
		
		filterPills.forEach((pill) => {
			if (!grouped[pill.label]) {
				grouped[pill.label] = [];
			}
			grouped[pill.label].push(pill);
		});

		return grouped;
	}, [filterPills]);

	if (!playerFilters || Object.keys(groupedPills).length === 0) {
		return null;
	}

	// Determine pill height based on page (half height for player-stats, team-stats, club-stats and comparison)
	const isHalfHeight = currentStatsSubPage === "player-stats" || currentStatsSubPage === "team-stats" || currentStatsSubPage === "club-stats" || currentStatsSubPage === "comparison";

	return (
		<div 
			data-filter-pills-container
			className='mb-2 md:mb-4 overflow-x-auto hide-scrollbar -mx-2 md:-mx-4 w-full'
			style={{ 
				WebkitOverflowScrolling: 'touch',
				touchAction: 'pan-x'
			}}>
			<div className='flex gap-2 min-w-max px-2 md:px-4 pr-2 md:pr-4'>
				{Object.entries(groupedPills).map(([label, pills]) => {
					// If only one pill in category, render normally
					if (pills.length === 1) {
						const pill = pills[0];
						return (
							<div
								key={pill.key}
								data-filter-chip={pill.value}
								className={`flex items-center gap-2 px-3 ${isHalfHeight ? "" : "py-1.5"} ${pillColour} rounded-full text-sm flex-shrink-0`}
								style={isHalfHeight ? { paddingTop: "1.5px", paddingBottom: "1.5px" } : undefined}>
								<span className='text-gray-900 whitespace-nowrap'>
									{pill.label}: {pill.value}
								</span>
								<button
									onClick={pill.onRemove}
									className={`flex items-center justify-center ${isHalfHeight ? "min-w-[24px] min-h-[24px]" : "min-w-[40px] min-h-[40px]"} text-gray-600 hover:text-gray-900 transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent`}
									aria-label={`Remove ${pill.label} filter`}>
									<XMarkIcon className='w-4 h-4' />
								</button>
							</div>
						);
					}

					// Multiple pills in same category - combine them
					return (
						<div
							key={`grouped-${label}`}
							data-filter-chip={pills[0].value}
							className={`flex items-center gap-2 px-3 ${isHalfHeight ? "" : "py-1.5"} ${pillColour} rounded-full text-sm flex-shrink-0`}
							style={isHalfHeight ? { paddingTop: "1.5px", paddingBottom: "1.5px" } : undefined}>
							<span className='text-gray-900 whitespace-nowrap'>{label}:</span>
							{pills.map((pill) => (
								<span key={pill.key} className='flex items-center gap-1'>
									<span className='text-gray-900 whitespace-nowrap'>{pill.value}</span>
									<button
										onClick={pill.onRemove}
										className={`flex items-center justify-center ${isHalfHeight ? "min-w-[24px] min-h-[24px]" : "min-w-[40px] min-h-[40px]"} text-gray-600 hover:text-gray-900 transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent`}
										aria-label={`Remove ${pill.label} ${pill.value} filter`}>
										<XMarkIcon className='w-4 h-4' />
									</button>
								</span>
							))}
						</div>
					);
				})}
			</div>
		</div>
	);
}

