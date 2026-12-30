"use client";

import { withPens } from "@/lib/utils/shootout";
import { FoldedSeasonsSketch, GamesSketch, LineupSketch, Sketch } from "@/components/skeletons/Sketches";
import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { XMarkIcon, ChevronDownIcon, ChevronRightIcon, FunnelIcon } from "@heroicons/react/24/outline";
import { useMemo } from "react";
import Reveal from "@/components/motion/Reveal";
import Unfold from "@/components/motion/Unfold";
import { step } from "@/components/motion/scenes/shared";
import { useMatchday } from "@/lib/motion/preference";
import { RESULT_COLOURS } from "@/lib/motion/resultColours";
import FullscreenModalContent from "@/components/modals/FullscreenModalContent";
import ModalWrapper from "@/components/modals/ModalWrapper";
import { useNavigationStore } from "@/lib/stores/navigation";
import { getActiveFilterCount } from "@/lib/utils/filterUtils";
import { matchRatingCircleClass } from "@/lib/utils/matchRatingDisplay";
import Skeleton from "@/components/skeletons/Bone";
import { HoverTooltip } from "@/components/ui/Tooltip";

interface AllGamesModalProps {
	isOpen: boolean;
	onClose: () => void;
	playerName: string;
	playerDisplayName: string;
}

interface SeasonSummary {
	season: string;
	apps: number;
	avgRating?: number | null;
}

interface GameSummary {
	fixtureId: string;
	date: string;
	opposition: string;
	homeOrAway: string;
	result: string;
	status?: string | null;
	dorkiniansGoals: number;
	conceded: number;
	compType: string;
	competition: string;
	homeScore: number;
	awayScore: number;
	team?: string;
	playerMinutes?: number;
	matchRating?: number | null;
	started?: boolean;
	playerOrder?: number;
	playerPosition?: string;
}

interface LineupPlayer {
	playerName: string;
	position: string;
	minutes: number;
	matchRating?: number | null;
	goals: number;
	assists: number;
	mom: number;
	yellowCards: number;
	redCards: number;
	saves: number;
	cleanSheets: number;
	conceded: number;
	ownGoals: number;
	penaltiesScored: number;
	penaltiesMissed: number;
	penaltiesConceded: number;
	penaltiesSaved: number;
}

/** Position order for sorting: GK, DEF, MID, FWD. Returns 0-3 or 4 for unknown. */
function positionSortOrder(position: string): number {
	const p = (position || "").toLowerCase();
	if (p.includes("goalkeeper") || p === "gk") return 0;
	if (p.includes("defender") || p === "def") return 1;
	if (p.includes("midfielder") || p === "mid") return 2;
	if (p.includes("forward") || p === "fwd") return 3;
	return 4;
}

/** Sort lineup by position (GK, DEF, MID, FWD) then by minutes descending. */
function sortLineupByPositionAndMinutes(lineup: LineupPlayer[]): LineupPlayer[] {
	return [...lineup].sort((a, b) => {
		const orderA = positionSortOrder(a.position);
		const orderB = positionSortOrder(b.position);
		if (orderA !== orderB) return orderA - orderB;
		return b.minutes - a.minutes;
	});
}

const OPTIONAL_LINEUP_COLUMNS: { key: keyof LineupPlayer; label: string }[] = [
	{ key: "saves", label: "SAVES" },
	{ key: "ownGoals", label: "OG" },
	{ key: "penaltiesScored", label: "PSC" },
	{ key: "penaltiesMissed", label: "PM" },
	{ key: "penaltiesConceded", label: "PCO" },
	{ key: "penaltiesSaved", label: "PSV" },
];

function getVisibleOptionalColumns(lineup: LineupPlayer[]): (keyof LineupPlayer)[] {
	return OPTIONAL_LINEUP_COLUMNS.filter(({ key }) =>
		lineup.some((row) => (row[key] as number) > 0)
	).map(({ key }) => key);
}

/** Position badge styling to match Positional Stats (GK=purple, DEF=amber, MID=green, FWD=teal). Returns { label, className }. */
function getPositionBadge(position: string): { label: string; className: string } {
	const p = (position || "").trim().toUpperCase();
	if (p.includes("GOAL") || p === "GK") return { label: "GK", className: "px-2 py-1 rounded text-xs font-medium bg-purple-600/30 text-purple-300" };
	if (p.includes("DEF") || p.includes("DEFENDER")) return { label: "DEF", className: "px-2 py-1 rounded text-xs font-medium bg-amber-700/30 text-amber-200" };
	if (p.includes("MID") || p.includes("MIDFIELDER")) return { label: "MID", className: "px-2 py-1 rounded text-xs font-medium bg-green-600/30 text-green-300" };
	if (p.includes("FWD") || p.includes("FORWARD")) return { label: "FWD", className: "px-2 py-1 rounded text-xs font-medium bg-teal-600/30 text-teal-300" };
	return { label: position || "-", className: "px-2 py-1 rounded text-xs font-medium bg-gray-700 text-gray-300" };
}

function formatDate(dateString: string): string {
	if (!dateString) return "";
	try {
		const date = new Date(dateString);
		return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
	} catch {
		return dateString;
	}
}

function formatResult(game: GameSummary): string {
	if (game.result) {
		return withPens(`${game.result} ${game.dorkiniansGoals}-${game.conceded}`, { result: game.result, ours: game.dorkiniansGoals, theirs: game.conceded, status: game.status });
	}
	if (game.homeScore != null && game.awayScore != null) {
		const isHome = game.homeOrAway?.toLowerCase() === "home";
		if (isHome) return `${game.homeScore}-${game.awayScore}`;
		return `${game.awayScore}-${game.homeScore}`;
	}
	return "TBD";
}

export default function AllGamesModal({
	isOpen,
	onClose,
	playerName,
	playerDisplayName,
}: AllGamesModalProps) {
	const { playerFilters, filterData, openFilterSidebar } = useNavigationStore();

	const matchday = useMatchday();
	const [seasonsState, setSeasonsState] = useState<{
		key: string;
		seasons: SeasonSummary[];
		error: string | null;
	}>({ key: "", seasons: [], error: null });

	const [expandedSeasons, setExpandedSeasons] = useState<Set<string>>(new Set());
	const [gamesBySeason, setGamesBySeason] = useState<Record<string, GameSummary[]>>({});
	const [gamesLoadingBySeason, setGamesLoadingBySeason] = useState<Record<string, boolean>>({});

	const [expandedFixtureIds, setExpandedFixtureIds] = useState<Set<string>>(new Set());
	const [lineupByFixtureId, setLineupByFixtureId] = useState<Record<string, LineupPlayer[]>>({});
	const [lineupLoadingByFixtureId, setLineupLoadingByFixtureId] = useState<Record<string, boolean>>({});

	const activeFilterCount = useMemo(
		() => getActiveFilterCount(playerFilters, filterData),
		[playerFilters, filterData]
	);

	// Invalidate cached games when filters change so next expand refetches with new filters
	const filtersKey = useMemo(() => {
		if (!playerFilters) return "";
		try {
			return JSON.stringify(playerFilters);
		} catch {
			return "";
		}
	}, [playerFilters]);

	const requestKey = isOpen && playerName ? `${playerName}:${filtersKey}` : "";
	const seasonsLoading = Boolean(requestKey) && seasonsState.key !== requestKey;
	const seasons = seasonsState.key === requestKey ? seasonsState.seasons : [];
	const seasonsError = seasonsState.key === requestKey ? seasonsState.error : null;

	/** Seasons to display: filter by time range when a specific season set is selected */
	const displayedSeasons = useMemo(() => {
		if (!seasons.length) return seasons;
		const tr = playerFilters?.timeRange;
		if (tr?.type === "season" && tr.seasons?.length) {
			const set = new Set(tr.seasons);
			return seasons.filter((s) => set.has(s.season));
		}
		return seasons;
	}, [seasons, playerFilters?.timeRange]);

	// Reset games cache when filters change (adjust state during render — React-allowed pattern)
	const [gamesCacheKey, setGamesCacheKey] = useState(filtersKey);
	if (isOpen && gamesCacheKey !== filtersKey) {
		setGamesCacheKey(filtersKey);
		setGamesBySeason({});
		setExpandedSeasons(new Set());
		setGamesLoadingBySeason({});
		setExpandedFixtureIds(new Set());
		setLineupByFixtureId({});
		setLineupLoadingByFixtureId({});
	}

	// Fetch seasons when modal opens or filters change (so app counts reflect current filters)
	useEffect(() => {
		if (!requestKey || !isOpen || !playerName) return;
		let cancelled = false;
		const filtersQuery =
			playerFilters != null && filtersKey !== ""
				? `&filters=${encodeURIComponent(filtersKey)}`
				: "";
		fetch(
			`/api/player-seasons-games?playerName=${encodeURIComponent(playerName)}${filtersQuery}`
		)
			.then((res) => {
				if (!res.ok) return res.json().then((d) => Promise.reject(d?.error || "Failed to load"));
				return res.json();
			})
			.then((data) => {
				if (!cancelled) {
					setSeasonsState({
						key: requestKey,
						seasons: data.seasons || [],
						error: null,
					});
				}
			})
			.catch((err) => {
				if (!cancelled) {
					setSeasonsState({
						key: requestKey,
						seasons: [],
						error: typeof err === "string" ? err : "Error loading seasons",
					});
				}
			});
		return () => {
			cancelled = true;
		};
	}, [requestKey, isOpen, playerName, filtersKey, playerFilters]);

	// When a season is expanded, fetch its games
	const toggleSeason = useCallback(
		(season: string) => {
			setExpandedSeasons((prev) => {
				const next = new Set(prev);
				if (next.has(season)) {
					next.delete(season);
					return next;
				}
				next.add(season);
				return next;
			});
			if (!gamesBySeason[season] && !gamesLoadingBySeason[season]) {
				setGamesLoadingBySeason((prev) => ({ ...prev, [season]: true }));
				const seasonParam = season.replace("/", "-");
				const filtersQuery =
					playerFilters != null
						? `&filters=${encodeURIComponent(JSON.stringify(playerFilters))}`
						: "";
				fetch(
					`/api/player-season-games?playerName=${encodeURIComponent(playerName)}&season=${encodeURIComponent(seasonParam)}${filtersQuery}`
				)
					.then((res) => {
						if (!res.ok) return res.json().then((d) => Promise.reject(d?.error || "Failed to load"));
						return res.json();
					})
					.then((data) => {
						setGamesBySeason((prev) => ({ ...prev, [season]: data.games || [] }));
					})
					.catch(() => {
						setGamesBySeason((prev) => ({ ...prev, [season]: [] }));
					})
					.finally(() => {
						setGamesLoadingBySeason((prev) => ({ ...prev, [season]: false }));
					});
			}
		},
		[playerName, playerFilters, gamesBySeason, gamesLoadingBySeason]
	);

	// When a game is expanded, fetch its lineup
	const toggleGame = useCallback((fixtureId: string) => {
		setExpandedFixtureIds((prev) => {
			const next = new Set(prev);
			if (next.has(fixtureId)) {
				next.delete(fixtureId);
				return next;
			}
			next.add(fixtureId);
			return next;
		});
		if (!lineupByFixtureId[fixtureId] && !lineupLoadingByFixtureId[fixtureId]) {
			setLineupLoadingByFixtureId((prev) => ({ ...prev, [fixtureId]: true }));
			fetch(
				`/api/fixture-lineup?fixtureId=${encodeURIComponent(fixtureId)}`
			)
				.then((res) => {
					if (!res.ok) return res.json().then((d) => Promise.reject(d?.error || "Failed to load"));
					return res.json();
				})
				.then((data) => {
					setLineupByFixtureId((prev) => ({ ...prev, [fixtureId]: data.lineup || [] }));
				})
				.catch(() => {
					setLineupByFixtureId((prev) => ({ ...prev, [fixtureId]: [] }));
				})
				.finally(() => {
					setLineupLoadingByFixtureId((prev) => ({ ...prev, [fixtureId]: false }));
				});
		}
	}, [lineupByFixtureId, lineupLoadingByFixtureId]);

	if (typeof window === "undefined") return null;
	if (!isOpen) return null;

	const modalContent = (
		<ModalWrapper
			isOpen={isOpen}
			onClose={onClose}
			backdropClassName="fixed inset-0 bg-black/50 z-[9999]"
			modalClassName="fixed inset-0 h-screen w-screen z-[10000] shadow-xl"
			ariaLabel={`All Games - ${playerDisplayName}`}
		>
			<FullscreenModalContent>
				{/* Header */}
				<div className="flex items-center justify-between p-4 border-b border-white/20">
					<h2 className="text-lg font-semibold text-white">All Games - {playerDisplayName}</h2>
					<div className="flex items-center gap-1">
						<HoverTooltip content="Open filters">
							<button
								type="button"
								onClick={openFilterSidebar}
								className="relative min-w-[44px] min-h-[44px] p-2 rounded-full hover:bg-white/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
								aria-label="Open filters"
							>
							<FunnelIcon className="w-6 h-6 text-white" />
							{activeFilterCount > 0 && (
								<span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-dorkinians-yellow text-black text-xs font-bold rounded-full">
									{activeFilterCount > 99 ? "99+" : activeFilterCount}
								</span>
							)}
							</button>
						</HoverTooltip>
						<button
							onClick={onClose}
							className="min-w-[44px] min-h-[44px] p-2 rounded-full hover:bg-white/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
							aria-label="Close All Games modal"
						>
							<XMarkIcon className="w-6 h-6 text-white" />
						</button>
					</div>
				</div>

				{/* Scrollable content */}
				<div
					className="flex-1 overflow-y-auto p-4 space-y-4"
					style={{ WebkitOverflowScrolling: "touch" }}
				>
					{seasonsLoading && (
						<Sketch as={<FoldedSeasonsSketch />} old={<div className="space-y-2">
							{[1, 2, 3].map((i) => (
								<Skeleton key={i} height={56} className="rounded-lg" />
							))}
						</div>} />
					)}

					{seasonsError && (
						<div className="p-4 bg-red-900/30 border border-red-500 rounded-lg text-red-200 text-center">
							{seasonsError}
						</div>
					)}

					{!seasonsLoading && !seasonsError && seasons.length === 0 && (
						<div className="text-center text-gray-400 py-8">No seasons found</div>
					)}

					{!seasonsLoading && !seasonsError && seasons.length > 0 && displayedSeasons.length === 0 && (
						<div className="text-center text-gray-400 py-8">No seasons match the current filters</div>
					)}

					{!seasonsLoading && !seasonsError && seasons.length > 0 && displayedSeasons.length > 0 && (
						<div className="space-y-2">
							{displayedSeasons.map((s) => {
								const isSeasonExpanded = expandedSeasons.has(s.season);
								const games = gamesBySeason[s.season] ?? [];
								const gamesLoading = gamesLoadingBySeason[s.season];
								const seasonAvgRating =
									s.avgRating != null && !Number.isNaN(Number(s.avgRating)) ? Number(s.avgRating) : null;

								return (
									<div key={s.season} className="rounded-lg border border-white/10 bg-white/5 overflow-hidden">
										<button
											type="button"
											onClick={() => toggleSeason(s.season)}
											className="w-full flex items-center justify-between p-4 text-left text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)]"
										>
											<span className="min-w-0">
												<span className="font-medium block">
													{s.season} Season ({s.apps} App{s.apps === 1 ? "" : "s"})
												</span>
												{seasonAvgRating != null && (
													<span className="mt-1 inline-flex items-center gap-1.5 text-xs font-normal text-white/70">
														Avg rating
														<span
															className={`px-1.5 py-0.5 rounded text-[0.7rem] font-semibold ${matchRatingCircleClass(seasonAvgRating)}`}
														>
															{seasonAvgRating.toFixed(1)}
														</span>
													</span>
												)}
											</span>
											{isSeasonExpanded ? (
												<ChevronDownIcon className="w-5 h-5 text-white flex-shrink-0" />
											) : (
												<ChevronRightIcon className="w-5 h-5 text-white flex-shrink-0" />
											)}
										</button>

										<Unfold open={isSeasonExpanded}>
											<Reveal key={gamesLoading ? "waiting" : "games"} playKey={`games:${playerName}:${s.season}:${gamesLoading}`} length={2400} className="px-4 pt-3 pb-4 space-y-3">
												{gamesLoading && (
													<Sketch as={<GamesSketch />} old={<div className="space-y-2">
														{[1, 2, 3].map((i) => (
															<Skeleton key={i} height={96} className="rounded-lg" />
														))}
													</div>} />
												)}
												{!gamesLoading && games.length === 0 && (
													<p className="text-gray-400 text-sm">No games in this season</p>
												)}
												{!gamesLoading &&
													games.length > 0 &&
													games.map((game, gameIndex) => {
														const isGameExpanded = expandedFixtureIds.has(game.fixtureId);
														const lineup = lineupByFixtureId[game.fixtureId];
														const lineupLoading = lineupLoadingByFixtureId[game.fixtureId];

														return (
															<div key={game.fixtureId} style={matchday ? step(Math.min(gameIndex, 12), { "--result": RESULT_COLOURS[game.result as "W" | "D" | "L"] ?? "transparent" }) : undefined} className={`bg-gray-800/50 rounded-lg border border-white/10 overflow-hidden ${matchday ? "sc-edge" : ""}`}>
																<button
																	type="button"
																	onClick={() => toggleGame(game.fixtureId)}
																	className="w-full text-left p-4 relative hover:bg-gray-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-inset"
																>
																	<div className="absolute top-4 right-4 flex flex-wrap justify-end gap-2 items-center max-w-[55%]">
																		{game.matchRating != null && !Number.isNaN(Number(game.matchRating)) && (
																			<HoverTooltip content="Automated match rating (1–10)">
																				<span
																					className={`px-2 py-1 rounded text-xs font-semibold ${matchRatingCircleClass(Number(game.matchRating))}`}
																				>
																					{Number(game.matchRating).toFixed(1)}
																				</span>
																			</HoverTooltip>
																		)}
																		{game.compType && (
																			<span
																				className={`px-2 py-1 rounded text-xs font-medium ${
																					game.compType?.toLowerCase() === "league"
																						? "bg-blue-600/30 text-blue-300"
																						: game.compType?.toLowerCase() === "cup"
																							? "bg-purple-600/30 text-purple-300"
																							: "bg-green-600/30 text-green-300"
																				}`}
																			>
																				{game.compType}
																			</span>
																		)}
																		<span
																			className={`px-2 py-1 rounded text-xs font-medium ${
																				game.homeOrAway?.toLowerCase() === "home"
																					? "bg-dorkinians-yellow/20 text-dorkinians-yellow"
																					: "bg-gray-700 text-gray-300"
																			}`}
																		>
																			{game.homeOrAway || "N/A"}
																		</span>
																	</div>
																	<div className="mb-2">
																		<span className="text-sm text-gray-400">{formatDate(game.date)}</span>
																	</div>
																	<div className="text-lg font-semibold text-white mb-2 pr-8">
																		{formatResult(game)}{" "}
																		<span className="text-base font-normal">
																			vs <span className="font-medium">{game.opposition || "Unknown"}</span>
																		</span>
																	</div>
																	{(game.team || game.competition) && (
																		<div className="text-sm text-gray-400">
																			{game.team && game.competition
																				? `${game.team} - ${game.competition}`
																				: game.team || game.competition}
																		</div>
																	)}
																	{(game.started !== undefined || game.playerMinutes !== undefined) && (
																		<div className="text-xs text-gray-500 mt-1">
																			{game.started === true ? "Started" : game.started === false ? "Bench" : ""}
																			{game.started !== undefined && game.playerMinutes !== undefined ? " · " : ""}
																			{game.playerMinutes !== undefined ? `${game.playerMinutes} min` : ""}
																			{game.playerPosition ? ` · ${game.playerPosition}` : ""}
																		</div>
																	)}
																	<div className="absolute bottom-4 right-4">
																		<ChevronDownIcon
																			className={`w-5 h-5 text-white transition-transform ${isGameExpanded ? "rotate-180" : ""}`}
																		/>
																	</div>
																</button>

																<Unfold open={isGameExpanded}>
																	<div className="border-t border-white/10 bg-gray-800/40">
																		{lineupLoading && (
																			<Sketch as={<LineupSketch />} old={<div className="p-4 text-gray-400 text-sm">Loading lineup…</div>} />
																		)}
																		{!lineupLoading && lineup && lineup.length === 0 && (
																			<div className="p-4 text-gray-400 text-sm">No lineup data</div>
																		)}
																		{!lineupLoading && lineup && lineup.length > 0 && (() => {
																			const sorted = sortLineupByPositionAndMinutes(lineup);
																			const optionalCols = getVisibleOptionalColumns(lineup);
																			const showRtgCol = sorted.some((row) => row.matchRating != null);
																			return (
																				<div className="overflow-x-auto">
																					<table className="w-full text-white text-[0.7rem]">
																						<thead>
																							<tr className="border-b border-white/20 bg-white/5">
																								<th className="sticky left-0 z-10 bg-gray-800 text-left py-2 px-2 shadow-[2px_0_4px_rgba(0,0,0,0.15)]">Player</th>
																								<th className="text-left py-2 px-2">POS</th>
																								<th className="text-right py-2 px-2">Mins</th>
																								{showRtgCol && <th className="text-right py-2 px-2">Rtg</th>}
																								<th className="text-right py-2 px-2">MoM</th>
																								<th className="text-right py-2 px-2">G</th>
																								<th className="text-right py-2 px-2">A</th>
																								<th className="text-right py-2 px-2">Y</th>
																								<th className="text-right py-2 px-2">R</th>
																								{optionalCols.map((key) => (
																									<th key={key} className="text-right py-2 px-2">
																										{OPTIONAL_LINEUP_COLUMNS.find((c) => c.key === key)?.label ?? key}
																									</th>
																								))}
																							</tr>
																						</thead>
																						<tbody>
																							{sorted.map((row, idx) => {
																								const isSelectedPlayer = row.playerName.trim().toLowerCase() === playerName.trim().toLowerCase();
																								return (
																									<tr
																										key={idx}
																										className={`border-b border-white/10 ${isSelectedPlayer ? "bg-dorkinians-yellow/20" : ""}`}
																									>
																										<td className={`sticky left-0 z-[1] py-2 px-2 shadow-[2px_0_4px_rgba(0,0,0,0.15)] ${isSelectedPlayer ? "bg-[#494C2F]" : "bg-gray-800"}`}>{row.playerName}</td>
																										<td className="py-2 px-2">
																											{(() => {
																												const badge = getPositionBadge(row.position);
																												return <span className={badge.className}>{badge.label}</span>;
																											})()}
																										</td>
																										<td className="py-2 px-2 text-right">{row.minutes}</td>
																										{showRtgCol && (
																											<td className="py-2 px-2 text-right">
																												{row.matchRating != null ? (
																													<span className={`inline-block px-1.5 py-0.5 rounded text-[0.65rem] font-medium ${matchRatingCircleClass(row.matchRating)}`}>
																														{row.matchRating.toFixed(1)}
																													</span>
																												) : (
																													""
																												)}
																											</td>
																										)}
																										<td className="py-2 px-2 text-right">{row.mom ? "✓" : ""}</td>
																										<td className="py-2 px-2 text-right">{row.goals > 0 ? row.goals : ""}</td>
																										<td className="py-2 px-2 text-right">{row.assists > 0 ? row.assists : ""}</td>
																										<td className="py-2 px-2 text-right">{row.yellowCards || ""}</td>
																										<td className="py-2 px-2 text-right">{row.redCards || ""}</td>
																										{optionalCols.map((key) => (
																											<td key={key} className="py-2 px-2 text-right">
																												{(row[key] as number) > 0 ? (row[key] as number) : ""}
																											</td>
																										))}
																									</tr>
																								);
																							})}
																						</tbody>
																					</table>
																				</div>
																			);
																		})()}
																	</div>
																</Unfold>
															</div>
														);
													})}
											</Reveal>
										</Unfold>
									</div>
								);
							})}
						</div>
					)}
				</div>

				{/* Footer */}
				<div className="flex justify-center p-4 border-t border-white/20">
					<button
						type="button"
						onClick={onClose}
						className="px-5 py-2 bg-dorkinians-yellow text-black text-sm font-semibold rounded-lg hover:bg-dorkinians-yellow/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
					>
						Close
					</button>
				</div>
			</FullscreenModalContent>
		</ModalWrapper>
	);

	return createPortal(modalContent, document.body);
}
