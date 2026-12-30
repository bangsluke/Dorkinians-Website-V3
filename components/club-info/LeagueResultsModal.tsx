"use client";

import { withPens } from "@/lib/utils/shootout";
import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { XMarkIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import { GamesSketch, Sketch } from "@/components/skeletons/Sketches";
import { FixturesListSkeleton } from "@/components/skeletons";
import FullscreenModalContent from "@/components/modals/FullscreenModalContent";
import ModalWrapper from "@/components/modals/ModalWrapper";
import Unfold from "@/components/motion/Unfold";
import { SeasonTiles } from "@/components/motion/scenes/league";
import { isMotionOn, useMatchday } from "@/lib/motion/preference";
import FixtureExpandedDetails, { type FixtureLineupPlayer } from "./FixtureExpandedDetails";
import VeoWatchMatchButtons from "./VeoWatchMatchButtons";

interface LeagueResultsModalProps {
	isOpen: boolean;
	onClose: () => void;
	teamKey: string;
	teamDisplayName: string;
	season: string;
}

interface Goalscorer {
	playerName: string;
	goals: number;
}

interface Fixture {
	fixtureId: string;
	date: string;
	opposition: string;
	homeOrAway: string;
	result: string;
	status?: string | null;
	homeScore: number;
	awayScore: number;
	dorkiniansGoals: number;
	conceded: number;
	compType: string;
	oppoOwnGoals: number;
	veoLink?: string | null;
	goalscorers: Goalscorer[];
	momPlayerName: string | null;
}

export default function LeagueResultsModal({ isOpen, onClose, teamKey, teamDisplayName, season }: LeagueResultsModalProps) {
	const matchday = useMatchday();
	const [fixtures, setFixtures] = useState<Fixture[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [expandedFixtureId, setExpandedFixtureId] = useState<string | null>(null);
	const [lineupByFixtureId, setLineupByFixtureId] = useState<Record<string, FixtureLineupPlayer[]>>({});
	const [lineupLoadingByFixtureId, setLineupLoadingByFixtureId] = useState<Record<string, boolean>>({});

	const toggleFixture = useCallback(
		(fixtureId: string) => {
			setExpandedFixtureId((prev) => (prev === fixtureId ? null : fixtureId));
			if (!lineupByFixtureId[fixtureId] && !lineupLoadingByFixtureId[fixtureId]) {
				setLineupLoadingByFixtureId((prev) => ({ ...prev, [fixtureId]: true }));
				fetch(`/api/fixture-lineup?fixtureId=${encodeURIComponent(fixtureId)}`)
					.then((res) => {
						if (!res.ok) return res.json().then((d) => Promise.reject(d?.error || "Failed to load"));
						return res.json();
					})
					.then((data) => {
						setLineupByFixtureId((prev) => ({ ...prev, [fixtureId]: data.lineup || [] }));
					})
					.catch(() => setLineupByFixtureId((prev) => ({ ...prev, [fixtureId]: [] })))
					.finally(() => setLineupLoadingByFixtureId((prev) => ({ ...prev, [fixtureId]: false })));
			}
		},
		[lineupByFixtureId, lineupLoadingByFixtureId],
	);

	// Fetch fixtures when modal opens
	useEffect(() => {
		if (!isOpen || !teamKey || !season) return;

		const fetchFixtures = async () => {
			setLoading(true);
			setError(null);
			try {
				const response = await fetch(`/api/league-fixtures?team=${encodeURIComponent(teamKey)}&season=${encodeURIComponent(season)}`);
				if (response.ok) {
					const data = await response.json();
					setFixtures(data.fixtures || []);
				} else {
					const errorData = await response.json();
					setError(errorData.error || "Failed to fetch fixtures");
				}
			} catch (err) {
				console.error("Error fetching fixtures:", err);
				setError("Error loading fixtures");
			} finally {
				setLoading(false);
			}
		};

		fetchFixtures();
	}, [isOpen, teamKey, season]);

	// Format season for display (2019-20 -> 2019/20)
	const formatSeason = (season: string) => {
		return season.replace("-", "/");
	};

	// Format date for display
	const formatDate = (dateString: string) => {
		if (!dateString) return "";
		try {
			const date = new Date(dateString);
			return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
		} catch {
			return dateString;
		}
	};

	// Format goalscorers for display (empty string when none; excludes zero-goal entries)
	const formatGoalscorers = (goalscorers: Goalscorer[] | undefined, oppoOwnGoals: number = 0): string => {
		const parts: string[] = [];

		if (goalscorers && Array.isArray(goalscorers) && goalscorers.length > 0) {
			const validGoalscorers = goalscorers.filter((g) => g && g.playerName && Number(g.goals) > 0);
			validGoalscorers.forEach((g) => {
				if (Number(g.goals) === 1) {
					parts.push(g.playerName);
				} else {
					parts.push(`${g.playerName} (${g.goals})`);
				}
			});
		}

		if (oppoOwnGoals > 0) {
			if (oppoOwnGoals === 1) {
				parts.push("Opponent Own Goal");
			} else {
				parts.push(`Opponent Own Goal (${oppoOwnGoals})`);
			}
		}

		if (parts.length === 0) {
			return "";
		}

		return parts.join(", ");
	};

	// Format result for display
	const formatResult = (fixture: Fixture): string => {
		if (fixture.result) {
			return withPens(`${fixture.result} ${fixture.dorkiniansGoals}-${fixture.conceded}`, { result: fixture.result, ours: fixture.dorkiniansGoals, theirs: fixture.conceded, status: fixture.status });
		}
		if (fixture.homeScore !== null && fixture.awayScore !== null) {
			const isHome = fixture.homeOrAway?.toLowerCase() === "home";
			if (isHome) {
				return `${fixture.homeScore}-${fixture.awayScore}`;
			}
			return `${fixture.awayScore}-${fixture.homeScore}`;
		}
		return "TBD";
	};

	if (typeof window === "undefined") {
		return null;
	}

	if (!isOpen) return null;

	const modalContent = (
		<ModalWrapper
			isOpen={isOpen}
			onClose={onClose}
			backdropClassName='fixed inset-0 bg-black/50 z-[9999]'
			modalClassName='fixed inset-0 h-screen w-screen z-[10000] shadow-xl'
			ariaLabel={`${teamDisplayName} - ${formatSeason(season)} league results`}>
			<FullscreenModalContent>
				{/* Header */}
				<div className='flex items-center justify-between p-4 border-b border-white/20'>
					<h2 className='text-lg font-semibold text-white'>
						{teamDisplayName} - {formatSeason(season)}
					</h2>
					<button
						onClick={onClose}
						className='min-w-[44px] min-h-[44px] p-2 rounded-full hover:bg-white/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'
						aria-label={`Close ${teamDisplayName} league results modal`}>
						<XMarkIcon className='w-6 h-6 text-white' />
					</button>
				</div>

				{/* Scrollable content - narrow centered column on large screens */}
				<div className='flex-1 overflow-y-auto p-4' style={{ WebkitOverflowScrolling: "touch" }}>
					<div className='space-y-4'>
					{loading && (
						<Sketch as={<GamesSketch count={5} />} old={<FixturesListSkeleton />} />
					)}

					{error && <div className='p-4 bg-red-900/30 border border-red-500 rounded-lg text-red-200 text-center'>{error}</div>}

					{!loading && !error && fixtures.length === 0 && (
						<div className='text-center text-gray-400 py-8'>No league fixtures found for this team and season</div>
					)}

					{!loading && !error && fixtures.length > 0 && (
						<div className='space-y-4'>
							{matchday ? (
								<SeasonTiles
									games={fixtures}
									playKey={`${teamKey}:${season}`}
									onPick={(id) => {
										if (expandedFixtureId !== id) toggleFixture(id);
										document.getElementById(`league-result-${id}`)?.scrollIntoView({ block: "start", behavior: isMotionOn() ? "smooth" : "auto" });
									}}
								/>
							) : null}
							{fixtures.map((fixture, index) => {
								const fixtureId = fixture.fixtureId ?? "";
								const isExpanded = expandedFixtureId === fixtureId;
								const lineup = fixtureId ? lineupByFixtureId[fixtureId] : undefined;
								const lineupLoading = fixtureId ? lineupLoadingByFixtureId[fixtureId] : false;
								const goalscorersText = formatGoalscorers(fixture.goalscorers, fixture.oppoOwnGoals || 0);
								return (
									<div key={fixtureId || index} id={fixtureId ? `league-result-${fixtureId}` : undefined} className='bg-gray-800/50 rounded-lg border border-white/10 overflow-hidden'>
										<button
											type='button'
											onClick={() => fixtureId && toggleFixture(fixtureId)}
											disabled={!fixtureId}
											className='w-full text-left p-4 relative hover:bg-gray-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-inset disabled:cursor-default'>
											{/* Labels in top right */}
											<div className='absolute top-4 right-4 flex gap-2 items-center'>
												{fixture.compType && (
													<span
														className={`px-2 py-1 rounded text-xs font-medium ${
															fixture.compType?.toLowerCase() === "league"
																? "bg-blue-600/30 text-blue-300"
																: fixture.compType?.toLowerCase() === "cup"
																	? "bg-purple-600/30 text-purple-300"
																	: "bg-green-600/30 text-green-300"
														}`}>
														{fixture.compType}
													</span>
												)}
												<span
													className={`px-2 py-1 rounded text-xs font-medium ${
														fixture.homeOrAway?.toLowerCase() === "home" ? "bg-dorkinians-yellow/20 text-dorkinians-yellow" : "bg-gray-700 text-gray-300"
													}`}>
													{fixture.homeOrAway || "N/A"}
												</span>
											</div>
											{/* Date */}
											<div className='mb-2'>
												<span className='text-sm text-gray-400'>{formatDate(fixture.date)}</span>
											</div>
											{/* Result and opponent */}
											<div className='text-lg font-semibold text-white mb-2 pr-8'>
												{formatResult(fixture)}{" "}
												<span className='text-base font-normal'>
													vs <span className='font-medium'>{fixture.opposition || "Unknown"}</span>
												</span>
											</div>
											{/* Goalscorers */}
											{goalscorersText && (
												<div className='text-sm text-gray-300 mt-2'>
													<span className='text-gray-400'>Goalscorers: </span>
													{goalscorersText}
												</div>
											)}
											{/* MoM */}
											{fixture.momPlayerName && (
												<div className='text-sm text-gray-300 mt-2'>
													<span className='text-gray-400'>MoM: </span>
													{fixture.momPlayerName}
												</div>
											)}
											{fixture.veoLink ? (
												<div className='mt-3 flex justify-center' onClick={(e) => e.stopPropagation()}>
													<VeoWatchMatchButtons
														veoLink={fixture.veoLink}
														testIdPrefix={`modal-fixture-${fixtureId || String(index)}`}
													/>
												</div>
											) : null}
											{fixtureId && (
												<div className='absolute bottom-4 right-4'>
													<ChevronDownIcon className={`w-5 h-5 text-white transition-transform ${isExpanded ? "rotate-180" : ""}`} />
												</div>
											)}
										</button>
										<Unfold open={Boolean(isExpanded && fixtureId)}>
											<div className='border-t border-white/10 bg-gray-800/40'>
												<FixtureExpandedDetails
													lineup={lineup}
													loading={Boolean(lineupLoading)}
													veoLink={fixture.veoLink}
													suppressVeoLink
													testIdPrefix={`modal-fixture-${fixtureId}`}
												/>
											</div>
										</Unfold>
									</div>
								);
							})}
						</div>
					)}
					</div>
				</div>

				{/* Footer */}
				<div className='flex justify-center p-4 border-t border-white/20'>
					<button
						type='button'
						onClick={onClose}
						className='px-5 py-2 bg-dorkinians-yellow text-black text-sm font-semibold rounded-lg hover:bg-dorkinians-yellow/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'>
						Close
					</button>
				</div>
			</FullscreenModalContent>
		</ModalWrapper>
	);

	return createPortal(modalContent, document.body);
}
