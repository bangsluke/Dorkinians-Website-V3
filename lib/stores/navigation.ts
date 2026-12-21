import { create } from "zustand";
import { WeeklyTOTW } from "@/types";
import { UmamiEvents } from "@/lib/analytics/events";
import { trackEvent } from "@/lib/utils/trackEvent";
import { log } from "../utils/logger";
import { CachedPageData, CACHE_TTL, isCacheValid, generatePageCacheKey } from "../utils/pageCache";
import { retryFetch } from "../utils/retryFetch";
import {
	notifyNeo4jColdStart,
	notifyNeo4jColdStartRecovered,
	notifyNeo4jColdStartStillFailing,
} from "../services/coldStartNotifier";

export type MainPage = "home" | "stats" | "totw" | "club-info" | "settings";
export type StatsSubPage = "player-stats" | "team-stats" | "club-stats" | "comparison";
export type TOTWSubPage = "totw" | "players-of-month";
export type ClubInfoSubPage = "club-information" | "league-information" | "club-captains" | "club-awards" | "useful-links";

function canonicalClubInfoSubPage(page: ClubInfoSubPage): ClubInfoSubPage {
	// Feature 11 merge: old "club-captains" deep-links now map to merged page.
	return page === "club-captains" ? "club-awards" : page;
}

// Player data interface matching TBL_Players schema
export interface PlayerData {
	id: string;
	playerName: string;
	allowOnSite: boolean;
	appearances: number;
	minutes: number;
	mom: number;
	goals: number;
	assists: number;
	yellowCards: number;
	redCards: number;
	saves: number;
	ownGoals: number;
	conceded: number;
	cleanSheets: number;
	gkCleanSheets: number;
	penaltiesScored: number;
	penaltiesMissed: number;
	penaltiesConceded: number;
	penaltiesSaved: number;
	penaltyShootoutPenaltiesScored: number;
	penaltyShootoutPenaltiesMissed: number;
	penaltyShootoutPenaltiesSaved: number;
	fantasyPoints: number;
	allGoalsScored: number;
	goalsPerApp: number;
	concededPerApp: number;
	minutesPerGoal: number;
	minutesPerCleanSheet: number;
	fantasyPointsPerApp: number;
	distance: number;
	awayGames: number;
	// Derived stats from statObject
	openPlayGoalsScored: number;
	goalInvolvements: number;
	minutesPerApp: number;
	momPerApp: number;
	yellowCardsPerApp: number;
	redCardsPerApp: number;
	savesPerApp: number;
	ownGoalsPerApp: number;
	cleanSheetsPerApp: number;
	penaltiesScoredPerApp: number;
	penaltiesMissedPerApp: number;
	penaltiesConcededPerApp: number;
	penaltiesSavedPerApp: number;
	assistsPerApp: number;
	goalInvolvementsPerApp: number;
	penaltyConversionRate: number;
	winRateWhenScoring: number;
	pointsPerGame: number;
	wins: number;
	draws: number;
	losses: number;
	homeGames: number;
	homeWins: number;
	homeGamesPercentWon: number;
	awayWins: number;
	awayGamesPercentWon: number;
	gamesPercentWon: number;

	// Position tracking
	gk: number;
	def: number;
	mid: number;
	fwd: number;
	gkMinutes: number;
	defMinutes: number;
	midMinutes: number;
	fwdMinutes: number;
	// Team and season tracking
	mostPlayedForTeam: string;
	mostPlayedForTeamAppearances: number;
	numberTeamsPlayedFor: number;
	mostScoredForTeam: string;
	mostScoredForTeamGoals: number;
	numberSeasonsPlayedFor: number;
	oppositionPlayed: number;
	competitionsCompeted: number;
	teammatesPlayedWith: number;
	graphLabel: string;
	/** Foundation: starter / ratings (filtered aggregates from API) */
	starts?: number;
	subAppearances?: number;
	winRateWhenStarting?: number;
	winRateFromBench?: number;
	startRatePercent?: number;
	averageMatchRating?: number | null;
	highestMatchRating?: number | null;
	matchesRated8Plus?: number;
	/** Future derived metrics (optional until seeded) */
	goalsPer90?: number | null;
	assistsPer90?: number | null;
	goalInvolvementsPer90?: number | null;
	ftpPer90?: number | null;
	cleanSheetsPer90?: number | null;
	concededPer90?: number | null;
	savesPer90?: number | null;
	savesPer90Metric?: number | null;
	cardsPer90?: number | null;
	momPer90?: number | null;
	momPer90Metric?: number | null;
	formCurrent?: number | null;
	formBaseline?: number | null;
	formTrend?: string | null;
	formPeak?: number | null;
	formPeakWeek?: string | null;
	/** Feature 5: career streaks on Player (from seeding; not filter-dependent) */
	currentScoringStreak?: number;
	currentAssistStreak?: number;
	currentGoalInvolvementStreak?: number;
	currentCleanSheetStreak?: number;
	currentAppearanceStreak?: number;
	currentStartStreak?: number;
	currentFullMatchStreak?: number;
	currentMomStreak?: number;
	currentDisciplineStreak?: number;
	currentWinStreak?: number;
	currentUnbeatenStreak?: number;
	seasonBestScoringStreak?: number;
	seasonBestAssistStreak?: number;
	seasonBestGoalInvolvementStreak?: number;
	seasonBestCleanSheetStreak?: number;
	seasonBestAppearanceStreak?: number;
	seasonBestStartStreak?: number;
	seasonBestFullMatchStreak?: number;
	seasonBestMomStreak?: number;
	seasonBestDisciplineStreak?: number;
	seasonBestWinStreak?: number;
	seasonBestUnbeatenStreak?: number;
	allTimeBestScoringStreak?: number;
	allTimeBestAssistStreak?: number;
	allTimeBestGoalInvolvementStreak?: number;
	allTimeBestAppearanceStreak?: number;
	allTimeBestCleanSheetStreak?: number;
	allTimeBestStartStreak?: number;
	allTimeBestFullMatchStreak?: number;
	allTimeBestMomStreak?: number;
	allTimeBestDisciplineStreak?: number;
	allTimeBestWinStreak?: number;
	allTimeBestUnbeatenStreak?: number;
	/** Feature 7 - graph insights (full graph; not filter-dependent) */
	bestPartnerName?: string | null;
	bestPartnerWinRate?: number | null;
	bestPartnerMatches?: number | null;
	partnershipsTopJson?: string | null;
	graphInsightsBestPartnerDisplay?: string | null;
	impactDelta?: number | null;
	impactWinRateWith?: number | null;
	impactWinRateWithout?: number | null;
	impactRatesDisplay?: string | null;
	impactSampleWith?: number | null;
	impactSampleWithout?: number | null;
}

// Cached player data with date validation
export interface CachedPlayerData {
	playerData: PlayerData;
	selectedDate: string; // YYYY-MM-DD format
}

// Team data interface matching team stats query response
export interface TeamData {
	team: string;
	gamesPlayed: number;
	wins: number;
	draws: number;
	losses: number;
	goalsScored: number;
	goalsConceded: number;
	goalDifference: number;
	cleanSheets: number;
	winPercentage: number;
	goalsPerGame: number;
	goalsConcededPerGame: number;
	pointsPerGame: number;
	homeGames: number;
	homeWins: number;
	homeWinPercentage: number;
	awayGames: number;
	awayWins: number;
	awayWinPercentage: number;
	totalAppearances: number;
	totalMinutes: number;
	totalMOM: number;
	totalGoals: number;
	totalAssists: number;
	totalYellowCards: number;
	totalRedCards: number;
	totalSaves: number;
	totalOwnGoals: number;
	totalPlayerCleanSheets: number;
	totalPenaltiesScored: number;
	totalPenaltiesMissed: number;
	totalPenaltiesConceded: number;
	totalPenaltiesSaved: number;
	totalFantasyPoints: number;
	totalDistance: number;
	goalsPerAppearance: number;
	assistsPerAppearance: number;
	momPerAppearance: number;
	minutesPerAppearance: number;
	fantasyPointsPerAppearance: number;
	numberOfSeasons: number;
	numberOfCompetitions: number;
	numberOfPlayers: number;
	/** Foundation tactical (from team-data-filtered) */
	formationBreakdown?: Array<{ formation: string; games: number; wins: number; winPercentage: number }>;
	/** Team/club streak card payload for current filter scope. */
	teamStreaks?: {
		wins: { current: number; seasonBest: number; allTimeBest: number; currentRange: { startDate: string | null; endDate: string | null }; seasonBestRange: { startDate: string | null; endDate: string | null }; allTimeBestRange: { startDate: string | null; endDate: string | null } };
		unbeaten: { current: number; seasonBest: number; allTimeBest: number; currentRange: { startDate: string | null; endDate: string | null }; seasonBestRange: { startDate: string | null; endDate: string | null }; allTimeBestRange: { startDate: string | null; endDate: string | null } };
		goalsScored: { current: number; seasonBest: number; allTimeBest: number; currentRange: { startDate: string | null; endDate: string | null }; seasonBestRange: { startDate: string | null; endDate: string | null }; allTimeBestRange: { startDate: string | null; endDate: string | null } };
		cleanSheets: { current: number; seasonBest: number; allTimeBest: number; currentRange: { startDate: string | null; endDate: string | null }; seasonBestRange: { startDate: string | null; endDate: string | null }; allTimeBestRange: { startDate: string | null; endDate: string | null } };
		noCards: { current: number; seasonBest: number; allTimeBest: number; currentRange: { startDate: string | null; endDate: string | null }; seasonBestRange: { startDate: string | null; endDate: string | null }; allTimeBestRange: { startDate: string | null; endDate: string | null } };
	};
	/** Longest active streak holder per category (XI or whole-club scope). */
	streakLeaders?: Array<{ category: string; label: string; playerName: string; value: number; startDate: string | null; endDate: string | null }>;
	/** Longest all-time streak holder per category (XI or whole-club scope). */
	streakLeadersAllTime?: Array<{ category: string; label: string; playerName: string; value: number; startDate: string | null; endDate: string | null }>;
}

// TOTW cache interfaces
export interface TOTWWeek {
	week: number;
	dateLookup: string;
	weekAdjusted: string;
}

export interface TOTWPlayer {
	playerName: string;
	ftpScore: number;
	position: string;
}

export interface CachedTOTWSeasons {
	seasons: string[];
	currentSeason: string | null;
}

export interface CachedTOTWWeeks {
	weeks: TOTWWeek[];
	currentWeek: number | null;
	latestGameweek?: string;
}

export interface CachedTOTWWeekData {
	totwData: WeeklyTOTW;
	players: TOTWPlayer[];
}

// Players of the Month cache interfaces
export interface POMMonthPlayerStats {
	appearances: number;
	goals: number;
	assists: number;
	cleanSheets: number;
	mom: number;
	yellowCards: number;
	redCards: number;
	saves: number;
	ownGoals: number;
	conceded: number;
	penaltiesScored: number;
	penaltiesMissed: number;
	penaltiesSaved: number;
	matchDetails: any[];
}

export interface CachedPOMSeasons {
	seasons: string[];
}

// Filter interfaces
export interface PlayerFilters {
	timeRange: {
		type: "allTime" | "season" | "beforeDate" | "afterDate" | "betweenDates";
		seasons: string[];
		beforeDate: string;
		afterDate: string;
		startDate: string;
		endDate: string;
	};
	teams: string[];
	location: ("Home" | "Away")[];
	opposition: {
		mode: "all" | "club" | "team";
		searchTerm: string;
	};
	competition: {
		mode: "types" | "individual";
		types: ("League" | "Cup" | "Friendly")[];
		searchTerm: string;
	};
	result: ("Win" | "Draw" | "Loss")[];
	position: ("GK" | "DEF" | "MID" | "FWD")[];
}

/** Rough count of non-default filter dimensions for analytics (low cardinality). */
function countActiveFilterDimensions(f: PlayerFilters): number {
	let n = 0;
	if (f.timeRange.type !== "allTime") n++;
	if (f.teams.length > 0) n++;
	if (f.location.length !== 2) n++;
	if (f.opposition.mode !== "all" || f.opposition.searchTerm) n++;
	if (f.competition.types.length !== 3 || f.competition.searchTerm) n++;
	if (f.result.length !== 3) n++;
	if (f.position.length !== 4) n++;
	return n;
}

interface NavigationState {
	// Main page navigation
	currentMainPage: MainPage;
	previousMainPage: MainPage | null; // Store previous page before navigating to settings
	// Stats sub-page navigation (for swipe gestures)
	currentStatsSubPage: StatsSubPage;
	// TOTW sub-page navigation
	currentTOTWSubPage: TOTWSubPage;
	// Club Info sub-page navigation
	currentClubInfoSubPage: ClubInfoSubPage;
	// Player selection state
	selectedPlayer: string | null;
	isPlayerSelected: boolean;
	isEditMode: boolean;
	// Player data caching
	cachedPlayerData: CachedPlayerData | null;
	isLoadingPlayerData: boolean;
	// Filter state - cached per stats sub-page
	playerFiltersByPage: Record<StatsSubPage, PlayerFilters>;
	playerFilters: PlayerFilters; // Current page filters (synced from playerFiltersByPage)
	isFilterSidebarOpen: boolean;
	hasUnsavedFilters: boolean;
	isAllGamesModalOpen: boolean;
		// Filter data cache
		filterData: {
			seasons: Array<{ season: string; startDate: string; endDate: string }>;
			teams: Array<{ name: string }>;
			opposition: Array<{ name: string }>;
			oppositionClubs: Array<{ shortTeamName: string }>;
			competitions: Array<{ name: string; type: string }>;
		};
	isFilterDataLoaded: boolean;
	// TOTW data cache
	cachedTOTWSeasons: CachedTOTWSeasons | null;
	cachedTOTWWeeks: Record<string, CachedTOTWWeeks>; // Keyed by season
	cachedTOTWWeekData: Record<string, CachedTOTWWeekData>; // Keyed by "season:week"
	// Players of the Month data cache
	cachedPOMSeasons: CachedPOMSeasons | null;
	cachedPOMMonths: Record<string, string[]>; // Keyed by season
	cachedPOMPlayerStats: Record<string, POMMonthPlayerStats>; // Keyed by "season:month:playerName"
	// Data table mode state
	shouldShowDataTable: boolean;
	// Stats page preload cache
	preloadedStatsData: {
		playerStats: Record<string, any>;
		teamStats: Record<string, any>;
		clubStats: Record<string, any>;
	};
	// Page data cache with 10-minute TTL
	pageDataCache: Record<string, CachedPageData>;
	// Navigation actions
	setMainPage: (page: MainPage) => void;
	setStatsSubPage: (page: StatsSubPage) => void;
	setTOTWSubPage: (page: TOTWSubPage) => void;
	setClubInfoSubPage: (page: ClubInfoSubPage) => void;
	// Player selection actions
	selectPlayer: (playerName: string, source?: "picker" | "recent") => void;
	clearPlayerSelection: () => void;
	enterEditMode: () => void;
	// Player data actions
	fetchAndCachePlayerData: (playerName: string) => Promise<void>;
	validateAndRefreshPlayerData: (playerName: string) => Promise<void>;
	// Filter actions
	openFilterSidebar: () => void;
	closeFilterSidebar: () => void;
	openAllGamesModal: () => void;
	closeAllGamesModal: () => void;
	updatePlayerFilters: (filters: Partial<PlayerFilters>) => void;
	applyPlayerFilters: () => Promise<void>;
	resetPlayerFilters: () => void;
	removeTimeRangeFilter: () => Promise<void>;
	removeTeamFilter: (team: string) => Promise<void>;
	removeLocationFilter: (location: "Home" | "Away") => Promise<void>;
	removeOppositionFilter: () => Promise<void>;
	removeCompetitionTypeFilter: (type: "League" | "Cup" | "Friendly") => Promise<void>;
	removeCompetitionSearchFilter: () => Promise<void>;
	removeResultFilter: (result: "Win" | "Draw" | "Loss") => Promise<void>;
	removePositionFilter: (position: "GK" | "DEF" | "MID" | "FWD") => Promise<void>;
	// Swipe navigation helpers
	nextStatsSubPage: () => void;
	previousStatsSubPage: () => void;
	nextTOTWSubPage: () => void;
	previousTOTWSubPage: () => void;
	nextClubInfoSubPage: () => void;
	previousClubInfoSubPage: () => void;
	// Initialization
	initializeFromStorage: () => void;
	// Filter data loading
	loadFilterData: () => Promise<void>;
	// TOTW cache actions
	cacheTOTWSeasons: (seasons: string[], currentSeason: string | null) => void;
	cacheTOTWWeeks: (season: string, weeks: TOTWWeek[], currentWeek: number | null, latestGameweek?: string) => void;
	cacheTOTWWeekData: (season: string, week: number, totwData: WeeklyTOTW, players: TOTWPlayer[]) => void;
	getCachedTOTWSeasons: () => CachedTOTWSeasons | null;
	getCachedTOTWWeeks: (season: string) => CachedTOTWWeeks | null;
	getCachedTOTWWeekData: (season: string, week: number) => CachedTOTWWeekData | null;
	// Players of the Month cache actions
	cachePOMSeasons: (seasons: string[]) => void;
	cachePOMMonths: (season: string, months: string[]) => void;
	cachePOMPlayerStats: (season: string, month: string, playerName: string, stats: POMMonthPlayerStats) => void;
	getCachedPOMSeasons: () => CachedPOMSeasons | null;
	getCachedPOMMonths: (season: string) => string[] | null;
	getCachedPOMPlayerStats: (season: string, month: string, playerName: string) => POMMonthPlayerStats | null;
	// Data table mode actions
	setDataTableMode: (enabled: boolean) => void;
	// Stats preload actions
	preloadStatsData: () => Promise<void>;
	getPreloadedData: (page: StatsSubPage, key: string) => any;
	// Page data cache actions
	getCachedPageData: (pageKey: string) => CachedPageData | null;
	setCachedPageData: (pageKey: string, data: any) => void;
	clearExpiredPageCache: () => void;
	clearPageCache: (pageKey?: string) => void;
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
	// Initial state
	currentMainPage: "home",
	previousMainPage: null,
	currentStatsSubPage: "player-stats",
	currentTOTWSubPage: "totw",
	currentClubInfoSubPage: "club-information",
	selectedPlayer: null,
	isPlayerSelected: false,
	isEditMode: false,
	cachedPlayerData: null,
	isLoadingPlayerData: false,
	// Filter initial state - cached per page
	playerFiltersByPage: {
		"player-stats": {
			timeRange: {
				type: "allTime",
				seasons: [],
				beforeDate: "",
				afterDate: "",
				startDate: "",
				endDate: "",
			},
			teams: [],
			location: ["Home", "Away"],
			opposition: {
				mode: "all",
				searchTerm: "",
			},
			competition: {
				mode: "types",
				types: ["League", "Cup", "Friendly"],
				searchTerm: "",
			},
			result: ["Win", "Draw", "Loss"],
			position: ["GK", "DEF", "MID", "FWD"],
		},
		"team-stats": {
			timeRange: {
				type: "allTime",
				seasons: [],
				beforeDate: "",
				afterDate: "",
				startDate: "",
				endDate: "",
			},
			teams: [],
			location: ["Home", "Away"],
			opposition: {
				mode: "all",
				searchTerm: "",
			},
			competition: {
				mode: "types",
				types: ["League", "Cup", "Friendly"],
				searchTerm: "",
			},
			result: ["Win", "Draw", "Loss"],
			position: ["GK", "DEF", "MID", "FWD"],
		},
		"club-stats": {
			timeRange: {
				type: "allTime",
				seasons: [],
				beforeDate: "",
				afterDate: "",
				startDate: "",
				endDate: "",
			},
			teams: [],
			location: ["Home", "Away"],
			opposition: {
				mode: "all",
				searchTerm: "",
			},
			competition: {
				mode: "types",
				types: ["League", "Cup", "Friendly"],
				searchTerm: "",
			},
			result: ["Win", "Draw", "Loss"],
			position: ["GK", "DEF", "MID", "FWD"],
		},
		"comparison": {
			timeRange: {
				type: "allTime",
				seasons: [],
				beforeDate: "",
				afterDate: "",
				startDate: "",
				endDate: "",
			},
			teams: [],
			location: ["Home", "Away"],
			opposition: {
				mode: "all",
				searchTerm: "",
			},
			competition: {
				mode: "types",
				types: ["League", "Cup", "Friendly"],
				searchTerm: "",
			},
			result: ["Win", "Draw", "Loss"],
			position: ["GK", "DEF", "MID", "FWD"],
		},
	},
	// Current page filters (synced from playerFiltersByPage)
	playerFilters: {
		timeRange: {
			type: "allTime",
			seasons: [],
			beforeDate: "",
			afterDate: "",
			startDate: "",
			endDate: "",
		},
		teams: [],
		location: ["Home", "Away"],
		opposition: {
			mode: "all",
			searchTerm: "",
		},
			competition: {
				mode: "types",
				types: ["League", "Cup", "Friendly"],
				searchTerm: "",
			},
		result: ["Win", "Draw", "Loss"],
		position: ["GK", "DEF", "MID", "FWD"],
	},
	isFilterSidebarOpen: false,
	hasUnsavedFilters: false,
	isAllGamesModalOpen: false,
	// Filter data cache
	filterData: {
		seasons: [],
		teams: [],
		opposition: [],
		oppositionClubs: [],
		competitions: [],
	},
	isFilterDataLoaded: false,
	// TOTW data cache initial state
	cachedTOTWSeasons: null,
	cachedTOTWWeeks: {},
	cachedTOTWWeekData: {},
	// Players of the Month data cache initial state
	cachedPOMSeasons: null,
	cachedPOMMonths: {},
	cachedPOMPlayerStats: {},
	shouldShowDataTable: false,
	preloadedStatsData: {
		playerStats: {},
		teamStats: {},
		clubStats: {},
	},
	// Page data cache initial state
	pageDataCache: {},

	// Initialize from localStorage after mount
	initializeFromStorage: () => {
		// Clear expired cache entries on initialization
		get().clearExpiredPageCache();
		
		// Set up periodic cache cleanup (every 5 minutes)
		if (typeof window !== "undefined") {
			setInterval(() => {
				get().clearExpiredPageCache();
			}, 5 * 60 * 1000); // 5 minutes
		}
		
		if (typeof window !== "undefined") {
			// Load navigation state from localStorage
			const savedMainPage = localStorage.getItem("dorkinians-current-main-page");
			let restoredMainPage: MainPage = "home";
			
			// If saved page is "settings", restore the previous page instead
			if (savedMainPage === "settings") {
				const previousMainPage = localStorage.getItem("dorkinians-previous-main-page");
				if (previousMainPage && (previousMainPage === "home" || previousMainPage === "stats" || previousMainPage === "totw" || previousMainPage === "club-info")) {
					restoredMainPage = previousMainPage as MainPage;
					set({ currentMainPage: restoredMainPage, previousMainPage: null });
					// Update localStorage with the restored page
					localStorage.setItem("dorkinians-current-main-page", restoredMainPage);
				} else {
					// Fallback to home if no previous page found
					restoredMainPage = "home";
					set({ currentMainPage: restoredMainPage, previousMainPage: null });
					localStorage.setItem("dorkinians-current-main-page", restoredMainPage);
				}
			} else if (savedMainPage && (savedMainPage === "home" || savedMainPage === "stats" || savedMainPage === "totw" || savedMainPage === "club-info" || savedMainPage === "settings")) {
				restoredMainPage = savedMainPage as MainPage;
				set({ currentMainPage: restoredMainPage });
			}

			// Load previous main page
			const savedPreviousMainPage = localStorage.getItem("dorkinians-previous-main-page");
			if (savedPreviousMainPage && (savedPreviousMainPage === "home" || savedPreviousMainPage === "stats" || savedPreviousMainPage === "totw" || savedPreviousMainPage === "club-info")) {
				set({ previousMainPage: savedPreviousMainPage as MainPage });
			}

			// Restore sub-pages - explicitly restore the sub-page that corresponds to the restored main page
			// This ensures proper ordering and that the correct sub-page is restored
			if (restoredMainPage === "stats") {
				const savedStatsSubPage = localStorage.getItem("dorkinians-current-stats-sub-page");
			if (savedStatsSubPage && (savedStatsSubPage === "player-stats" || savedStatsSubPage === "team-stats" || savedStatsSubPage === "club-stats" || savedStatsSubPage === "comparison")) {
				set({ currentStatsSubPage: savedStatsSubPage as StatsSubPage });
			}
			} else if (restoredMainPage === "totw") {
				const savedTOTWSubPage = localStorage.getItem("dorkinians-current-totw-sub-page");
				if (savedTOTWSubPage && (savedTOTWSubPage === "totw" || savedTOTWSubPage === "players-of-month")) {
					set({ currentTOTWSubPage: savedTOTWSubPage as TOTWSubPage });
				}
			} else if (restoredMainPage === "club-info") {
				const savedClubInfoSubPage = localStorage.getItem("dorkinians-current-club-info-sub-page");
				if (savedClubInfoSubPage && (savedClubInfoSubPage === "club-information" || savedClubInfoSubPage === "league-information" || savedClubInfoSubPage === "club-captains" || savedClubInfoSubPage === "club-awards" || savedClubInfoSubPage === "useful-links")) {
					set({ currentClubInfoSubPage: canonicalClubInfoSubPage(savedClubInfoSubPage as ClubInfoSubPage) });
				}
			}

			const saved = localStorage.getItem("dorkinians-selected-player");
			const cachedData = localStorage.getItem("dorkinians-cached-player-data");

			if (cachedData) {
				try {
					const parsedData: CachedPlayerData = JSON.parse(cachedData);
				} catch (error) {
					console.error("❌ [Cached Data] Failed to parse:", error);
				}
			}

			if (saved) {
				set({ selectedPlayer: saved, isPlayerSelected: true });

				// Load cached player data if available
				if (cachedData) {
					try {
						const parsedData: CachedPlayerData = JSON.parse(cachedData);
						set({ cachedPlayerData: parsedData });
					} catch (error) {
						console.error("❌ [Cached Data] Failed to parse cached player data:", error);
						localStorage.removeItem("dorkinians-cached-player-data");
					}
				}
			} else {
				log("info", "ℹ️ [Player Selection] No saved player found in localStorage");
			}

			// Load filters per page if available
			const savedFilters = localStorage.getItem("dorkinians-player-filters-by-page");
			if (savedFilters) {
				try {
					const parsedFilters: Record<StatsSubPage, PlayerFilters> | null = JSON.parse(savedFilters);
					const currentPage = get().currentStatsSubPage;
					const defaultFilters = get().playerFiltersByPage;
					
					// Validate parsedFilters is an object before accessing properties
					if (!parsedFilters || typeof parsedFilters !== "object" || Array.isArray(parsedFilters)) {
						throw new Error("Invalid filters format");
					}
					
					// Validate and fix incomplete filter structures
					const validatedFilters: Record<StatsSubPage, PlayerFilters> = {
						"player-stats": parsedFilters["player-stats"] && parsedFilters["player-stats"].timeRange 
							? parsedFilters["player-stats"] 
							: defaultFilters["player-stats"],
						"team-stats": parsedFilters["team-stats"] && parsedFilters["team-stats"].timeRange 
							? parsedFilters["team-stats"] 
							: defaultFilters["team-stats"],
						"club-stats": parsedFilters["club-stats"] && parsedFilters["club-stats"].timeRange 
							? parsedFilters["club-stats"] 
							: defaultFilters["club-stats"],
						"comparison": parsedFilters["comparison"] && parsedFilters["comparison"].timeRange 
							? parsedFilters["comparison"] 
							: defaultFilters["comparison"],
					};
					
					const currentPageFilters = validatedFilters[currentPage] || validatedFilters["player-stats"];
					
					set({ 
						playerFiltersByPage: validatedFilters,
						playerFilters: currentPageFilters,
					});
					
					// Apply filters on initial load if player is selected
					const { selectedPlayer: currentPlayer } = get();
					if (currentPlayer) {
						setTimeout(() => {
							get().applyPlayerFilters();
						}, 0);
					}
				} catch (error) {
					console.error("❌ [Filters] Failed to parse saved filters:", error);
					localStorage.removeItem("dorkinians-player-filters-by-page");
					
					// Apply default filters on initial load if player is selected
					const { selectedPlayer: currentPlayer } = get();
					if (currentPlayer) {
						setTimeout(() => {
							get().applyPlayerFilters();
						}, 0);
					}
				}
			} else {
				// No saved filters, apply default filters on initial load if player is selected
				const { selectedPlayer: currentPlayer } = get();
				if (currentPlayer) {
					setTimeout(() => {
						get().applyPlayerFilters();
					}, 0);
				}
			}
		}
	},

	// Main page navigation
	setMainPage: (page: MainPage) => {
		log("info", "🏠 [Navigation] setMainPage called with page:", page);
		log("info", "📊 [Navigation] Current state before change:", {
			selectedPlayer: get().selectedPlayer,
			isPlayerSelected: get().isPlayerSelected,
			currentMainPage: get().currentMainPage,
		});

		const currentPage = get().currentMainPage;

		// Store previous page before navigating to settings
		if (page === "settings" && currentPage !== "settings") {
			set({ previousMainPage: currentPage });
			// Persist previous page to localStorage
			if (typeof window !== "undefined") {
				localStorage.setItem("dorkinians-previous-main-page", currentPage);
			}
		}

		set({ currentMainPage: page });

		// Don't reset sub-pages when navigating between pages - they are preserved via localStorage
		// Sub-pages are persisted in setStatsSubPage, setTOTWSubPage, and setClubInfoSubPage actions
		// initializeFromStorage will restore the correct sub-page when returning to a page

		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-current-main-page", page);
		}

		log("info", "📊 [Navigation] State after change:", {
			selectedPlayer: get().selectedPlayer,
			isPlayerSelected: get().isPlayerSelected,
			currentMainPage: get().currentMainPage,
		});
	},

	setStatsSubPage: (page: StatsSubPage) => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const filtersByPage = get().playerFiltersByPage;
		
		// Save current page filters (ensure currentFilters is valid)
		const updatedFiltersByPage = {
			...filtersByPage,
			[currentPage]: currentFilters || filtersByPage[currentPage] || filtersByPage["player-stats"],
		};
		
		// Load filters for new page, fallback to default if undefined
		const newPageFilters = updatedFiltersByPage[page] || filtersByPage[page] || filtersByPage["player-stats"];
		
		// Ensure newPageFilters has all required properties
		if (!newPageFilters || !newPageFilters.timeRange) {
			const defaultFilters = filtersByPage["player-stats"];
			set({
				currentStatsSubPage: page,
				playerFiltersByPage: {
					...updatedFiltersByPage,
					[page]: defaultFilters,
				},
				playerFilters: defaultFilters,
				hasUnsavedFilters: false,
			});
		} else {
			set({
				currentStatsSubPage: page,
				playerFiltersByPage: updatedFiltersByPage,
				playerFilters: newPageFilters,
				hasUnsavedFilters: false,
			});
		}
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(get().playerFiltersByPage));
			localStorage.setItem("dorkinians-current-stats-sub-page", page);
		}

		if (typeof window !== "undefined" && page !== currentPage) {
			trackEvent(UmamiEvents.SubpageViewed, { section: "stats", subSection: page });
		}
	},

	setTOTWSubPage: (page: TOTWSubPage) => {
		const prev = get().currentTOTWSubPage;
		set({ currentTOTWSubPage: page });
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-current-totw-sub-page", page);
		}

		if (typeof window !== "undefined" && page !== prev) {
			trackEvent(UmamiEvents.SubpageViewed, { section: "totw", subSection: page });
		}
	},

	setClubInfoSubPage: (page: ClubInfoSubPage) => {
		const canonical = canonicalClubInfoSubPage(page);
		const prev = get().currentClubInfoSubPage;
		set({ currentClubInfoSubPage: canonical });
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-current-club-info-sub-page", canonical);
		}

		if (typeof window !== "undefined" && canonical !== prev) {
			trackEvent(UmamiEvents.SubpageViewed, { section: "club-info", subSection: canonical });
		}
	},

	// Player selection actions
	selectPlayer: (playerName: string, source: "picker" | "recent" = "picker") => {
		// Save to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-selected-player", playerName);
			
			// Track recently selected players (max 5, most recent first)
			try {
				const recentPlayersKey = "dorkinians-recent-players";
				const existing = localStorage.getItem(recentPlayersKey);
				let recentPlayers: string[] = existing ? JSON.parse(existing) : [];
				
				// Remove player if already in list (to avoid duplicates)
				recentPlayers = recentPlayers.filter((p) => p !== playerName);
				
				// Add to front
				recentPlayers.unshift(playerName);
				
				// Keep only the 5 most recent
				recentPlayers = recentPlayers.slice(0, 5);
				
				localStorage.setItem(recentPlayersKey, JSON.stringify(recentPlayers));
			} catch (e) {
				log("warn", "Failed to save recent players:", e);
			}
		}
		set({ selectedPlayer: playerName, isPlayerSelected: true, isEditMode: false });

		if (typeof window !== "undefined") {
			trackEvent(UmamiEvents.PlayerSelected, { source, playerName });
		}

		// Fetch and cache player data asynchronously
		get().fetchAndCachePlayerData(playerName);
	},

	clearPlayerSelection: () => {
		// Remove from localStorage
		if (typeof window !== "undefined") {
			localStorage.removeItem("dorkinians-selected-player");
			localStorage.removeItem("dorkinians-cached-player-data");
		}
		set({
			selectedPlayer: null,
			isPlayerSelected: false,
			isEditMode: false,
			cachedPlayerData: null,
		});
	},

	enterEditMode: () => {
		// Clear player from localStorage
		if (typeof window !== "undefined") {
			localStorage.removeItem("dorkinians-selected-player");
			localStorage.removeItem("dorkinians-cached-player-data");
		}
		// Clear all player-related state
		set({
			isEditMode: true,
			isPlayerSelected: false,
			selectedPlayer: null,
			cachedPlayerData: null,
			isLoadingPlayerData: false,
		});

		if (typeof window !== "undefined") {
			trackEvent(UmamiEvents.PlayerEditStarted, { section: "home" });
		}
	},

	// Player data actions
	fetchAndCachePlayerData: async (playerName: string) => {
		set({ isLoadingPlayerData: true });

		try {
			// Prefer stats bootstrap (one round-trip: player-data + seasonal/team + awards/captains)
			const { fetchPlayerStatsBootstrap } = await import("@/lib/utils/playerStatsBootstrapCache");
			const bootstrap = await fetchPlayerStatsBootstrap(playerName);
			if (bootstrap?.playerData) {
				const currentDate = new Date().toISOString().split("T")[0];
				const cachedData: CachedPlayerData = {
					playerData: bootstrap.playerData as CachedPlayerData["playerData"],
					selectedDate: currentDate,
				};
				if (typeof window !== "undefined") {
					localStorage.setItem("dorkinians-cached-player-data", JSON.stringify(cachedData));
				}
				set({ cachedPlayerData: cachedData });
				return;
			}

			const response = await retryFetch(
				`/api/player-data?playerName=${encodeURIComponent(playerName)}`,
				undefined,
				{
					onRetryableFailure: () => {
						notifyNeo4jColdStart();
					},
					onRecovered: () => {
						notifyNeo4jColdStartRecovered();
					},
				},
			);
			if (response.ok) {
				const { playerData } = await response.json();
				const currentDate = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format

				const cachedData: CachedPlayerData = {
					playerData,
					selectedDate: currentDate,
				};

				// Save to localStorage
				if (typeof window !== "undefined") {
					localStorage.setItem("dorkinians-cached-player-data", JSON.stringify(cachedData));
				}

				set({ cachedPlayerData: cachedData });
			} else {
				log("error", "Failed to fetch player data:", response.statusText);
				notifyNeo4jColdStartStillFailing();
			}
		} catch (error) {
			log("error", "Error fetching player data:", error);
			notifyNeo4jColdStartStillFailing();
		} finally {
			set({ isLoadingPlayerData: false });
		}
	},

	validateAndRefreshPlayerData: async (playerName: string) => {
		const { cachedPlayerData } = get();

		if (!cachedPlayerData) {
			// No cached data, fetch fresh
			await get().fetchAndCachePlayerData(playerName);
			return;
		}

		const currentDate = new Date().toISOString().split("T")[0];
		const cachedDate = cachedPlayerData.selectedDate;

		if (currentDate !== cachedDate) {
			// Date has changed, refresh data
			log("info", `Player data is stale (${cachedDate} vs ${currentDate}), refreshing...`);
			await get().fetchAndCachePlayerData(playerName);
		}
	},

	// Swipe navigation within stats
	nextStatsSubPage: () => {
		const { currentStatsSubPage, playerFilters, playerFiltersByPage } = get();
		// Always show all 4 pages: Player Stats, Team Stats, Club Stats, Player Comparison
		const availablePages: StatsSubPage[] = [
			"player-stats" as StatsSubPage,
			"team-stats" as StatsSubPage,
			"club-stats" as StatsSubPage,
			"comparison" as StatsSubPage,
		];
		const currentIndex = availablePages.indexOf(currentStatsSubPage);
		const nextIndex = (currentIndex + 1) % availablePages.length;
		const nextPage = availablePages[nextIndex];
		
		// Save current page filters and load next page filters
		const updatedFiltersByPage = {
			...playerFiltersByPage,
			[currentStatsSubPage]: playerFilters,
		};
		
		set({
			currentStatsSubPage: nextPage,
			playerFiltersByPage: updatedFiltersByPage,
			playerFilters: updatedFiltersByPage[nextPage],
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
			trackEvent(UmamiEvents.SubpageViewed, { section: "stats", subSection: nextPage });
		}
	},

	previousStatsSubPage: () => {
		const { currentStatsSubPage, playerFilters, playerFiltersByPage } = get();
		// Always show all 4 pages: Player Stats, Team Stats, Club Stats, Player Comparison
		const availablePages: StatsSubPage[] = [
			"player-stats" as StatsSubPage,
			"team-stats" as StatsSubPage,
			"club-stats" as StatsSubPage,
			"comparison" as StatsSubPage,
		];
		const currentIndex = availablePages.indexOf(currentStatsSubPage);
		const prevIndex = currentIndex === 0 ? availablePages.length - 1 : currentIndex - 1;
		const prevPage = availablePages[prevIndex];
		
		// Save current page filters and load previous page filters
		const updatedFiltersByPage = {
			...playerFiltersByPage,
			[currentStatsSubPage]: playerFilters,
		};
		
		set({
			currentStatsSubPage: prevPage,
			playerFiltersByPage: updatedFiltersByPage,
			playerFilters: updatedFiltersByPage[prevPage],
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
			trackEvent(UmamiEvents.SubpageViewed, { section: "stats", subSection: prevPage });
		}
	},

	// Swipe navigation within TOTW
	nextTOTWSubPage: () => {
		const { currentTOTWSubPage } = get();
		const subPages: TOTWSubPage[] = ["totw", "players-of-month"];
		const currentIndex = subPages.indexOf(currentTOTWSubPage);
		const nextIndex = (currentIndex + 1) % subPages.length;
		const next = subPages[nextIndex];
		set({ currentTOTWSubPage: next });
		if (typeof window !== "undefined" && next !== currentTOTWSubPage) {
			trackEvent(UmamiEvents.SubpageViewed, { section: "totw", subSection: next, source: "swipe" });
		}
	},

	previousTOTWSubPage: () => {
		const { currentTOTWSubPage } = get();
		const subPages: TOTWSubPage[] = ["totw", "players-of-month"];
		const currentIndex = subPages.indexOf(currentTOTWSubPage);
		const prevIndex = currentIndex === 0 ? subPages.length - 1 : currentIndex - 1;
		const prev = subPages[prevIndex];
		set({ currentTOTWSubPage: prev });
		if (typeof window !== "undefined" && prev !== currentTOTWSubPage) {
			trackEvent(UmamiEvents.SubpageViewed, { section: "totw", subSection: prev, source: "swipe" });
		}
	},

	// Swipe navigation within Club Info
	nextClubInfoSubPage: () => {
		const { currentClubInfoSubPage } = get();
		const subPages: ClubInfoSubPage[] = ["club-information", "league-information", "club-awards", "useful-links"];
		const currentIndex = subPages.indexOf(canonicalClubInfoSubPage(currentClubInfoSubPage));
		const nextIndex = (currentIndex + 1) % subPages.length;
		const next = subPages[nextIndex];
		set({ currentClubInfoSubPage: next });
		if (typeof window !== "undefined" && next !== currentClubInfoSubPage) {
			trackEvent(UmamiEvents.SubpageViewed, { section: "club-info", subSection: next, source: "swipe" });
		}
	},

	previousClubInfoSubPage: () => {
		const { currentClubInfoSubPage } = get();
		const subPages: ClubInfoSubPage[] = ["club-information", "league-information", "club-awards", "useful-links"];
		const currentIndex = subPages.indexOf(canonicalClubInfoSubPage(currentClubInfoSubPage));
		const prevIndex = currentIndex === 0 ? subPages.length - 1 : currentIndex - 1;
		const prev = subPages[prevIndex];
		set({ currentClubInfoSubPage: prev });
		if (typeof window !== "undefined" && prev !== currentClubInfoSubPage) {
			trackEvent(UmamiEvents.SubpageViewed, { section: "club-info", subSection: prev, source: "swipe" });
		}
	},

	// Filter actions
	openFilterSidebar: () => {
		set({ isFilterSidebarOpen: true });
	},

	closeFilterSidebar: () => {
		// The unsaved changes check is now handled in FilterSidebar component
		// using hasFilterChanges() to compare with snapshot
		set({ isFilterSidebarOpen: false, hasUnsavedFilters: false });
	},

	openAllGamesModal: () => {
		set({ isAllGamesModalOpen: true });
	},
	closeAllGamesModal: () => set({ isAllGamesModalOpen: false }),

	updatePlayerFilters: (filters: Partial<PlayerFilters>) => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const newFilters = { ...currentFilters, ...filters };
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: newFilters,
		};
		set({
			playerFilters: newFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: true,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
	},

	applyPlayerFilters: async () => {
		const { selectedPlayer, playerFilters } = get();
		if (!selectedPlayer) return;

		// Apply filters for player
		set({ isFilterSidebarOpen: false, hasUnsavedFilters: false });

		// Fetch filtered player data
		try {
			set({ isLoadingPlayerData: true });

			// Get CSRF token headers
			const { getCsrfHeaders } = await import("@/lib/middleware/csrf");
			const csrfHeaders = getCsrfHeaders();

			const response = await retryFetch(
				"/api/player-data-filtered",
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						...csrfHeaders,
					},
					body: JSON.stringify({
						playerName: selectedPlayer,
						filters: playerFilters,
					}),
				},
				{
					onRetryableFailure: () => {
						notifyNeo4jColdStart();
					},
					onRecovered: () => {
						notifyNeo4jColdStartRecovered();
					},
				},
			);

			if (response.ok) {
				const data = await response.json();

				// Log copyable query for debugging
				// if (data.debug && data.debug.copyPasteQuery) {
				// 	console.log("🔍 COPY-PASTE QUERY FOR MANUAL TESTING:");
				// 	console.log(data.debug.copyPasteQuery);
				// }

				const currentDate = new Date().toISOString().split("T")[0];

				// Cache the filtered data
				const cachedData: CachedPlayerData = {
					playerData: data.playerData,
					selectedDate: currentDate,
				};

				// Save to localStorage
				if (typeof window !== "undefined") {
					localStorage.setItem("dorkinians-cached-player-data", JSON.stringify(cachedData));
				}

				set({
					cachedPlayerData: cachedData,
					isLoadingPlayerData: false,
				});

				if (typeof window !== "undefined") {
					const pf = get().playerFilters;
					trackEvent(UmamiEvents.FiltersApplied, {
						activeFilterCount: countActiveFilterDimensions(pf),
						timeRangeType: pf.timeRange.type,
						statsSubPage: get().currentStatsSubPage,
					});
				}
			} else {
				log("error", "Failed to fetch filtered player data:", response.statusText);
				const errorText = await response.text();
				log("error", "Filtered player data error response:", errorText);
				notifyNeo4jColdStartStillFailing();
				set({ isLoadingPlayerData: false });
			}
		} catch (error) {
			log("error", "Error fetching filtered player data:", error);
			notifyNeo4jColdStartStillFailing();
			set({ isLoadingPlayerData: false });
		}
	},

		resetPlayerFilters: () => {
		const currentPage = get().currentStatsSubPage;
		const defaultFilters: PlayerFilters = {
			timeRange: {
				type: "allTime",
				seasons: [],
				beforeDate: "",
				afterDate: "",
				startDate: "",
				endDate: "",
			},
			teams: [],
			location: ["Home", "Away"],
			opposition: {
				mode: "all",
				searchTerm: "",
			},
			competition: {
				mode: "types",
				types: ["League", "Cup", "Friendly"],
				searchTerm: "",
			},
			result: ["Win", "Draw", "Loss"],
			position: ["GK", "DEF", "MID", "FWD"],
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: defaultFilters,
		};
		set({
			playerFilters: defaultFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
			trackEvent(UmamiEvents.FiltersReset, { statsSubPage: currentPage });
		}
	},

	removeTimeRangeFilter: async () => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters: PlayerFilters = {
			...currentFilters,
			timeRange: {
				type: "allTime" as const,
				seasons: [],
				beforeDate: "",
				afterDate: "",
				startDate: "",
				endDate: "",
			},
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	removeTeamFilter: async (team: string) => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters = {
			...currentFilters,
			teams: currentFilters.teams.filter((t) => t !== team),
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	removeLocationFilter: async (location: "Home" | "Away") => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters = {
			...currentFilters,
			location: currentFilters.location.filter((l) => l !== location),
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	removeOppositionFilter: async () => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters = {
			...currentFilters,
			opposition: {
				mode: "all" as const,
				searchTerm: "",
			},
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	removeCompetitionTypeFilter: async (type: "League" | "Cup" | "Friendly") => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters = {
			...currentFilters,
			competition: {
				...currentFilters.competition,
				types: currentFilters.competition.types.filter((t) => t !== type),
			},
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	removeCompetitionSearchFilter: async () => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters = {
			...currentFilters,
			competition: {
				...currentFilters.competition,
				mode: "types" as const,
				searchTerm: "",
			},
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	removeResultFilter: async (result: "Win" | "Draw" | "Loss") => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters = {
			...currentFilters,
			result: currentFilters.result.filter((r) => r !== result),
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	removePositionFilter: async (position: "GK" | "DEF" | "MID" | "FWD") => {
		const currentPage = get().currentStatsSubPage;
		const currentFilters = get().playerFilters;
		const updatedFilters = {
			...currentFilters,
			position: currentFilters.position.filter((p) => p !== position),
		};
		const updatedFiltersByPage = {
			...get().playerFiltersByPage,
			[currentPage]: updatedFilters,
		};
		set({
			playerFilters: updatedFilters,
			playerFiltersByPage: updatedFiltersByPage,
			hasUnsavedFilters: false,
		});
		
		// Persist to localStorage
		if (typeof window !== "undefined") {
			localStorage.setItem("dorkinians-player-filters-by-page", JSON.stringify(updatedFiltersByPage));
		}
		
		await get().applyPlayerFilters();
	},

	// Load filter data asynchronously
	loadFilterData: async () => {
		if (get().isFilterDataLoaded) return; // Already loaded

		try {
			const retryOptions = {
				onRetryableFailure: () => {
					notifyNeo4jColdStart();
				},
				onRecovered: () => {
					notifyNeo4jColdStartRecovered();
				},
			};

			// Single bootstrap round-trip (falls back to legacy parallel GETs if needed)
			const bootstrapResponse = await retryFetch("/api/filter-bootstrap", undefined, retryOptions);
			if (bootstrapResponse.ok) {
				const bootstrap = (await bootstrapResponse.json()) as {
					seasons?: unknown[];
					teams?: unknown[];
					opposition?: unknown[];
					oppositionClubs?: unknown[];
					competitions?: unknown[];
					players?: Array<{ playerName: string; mostPlayedForTeam?: string }>;
				};
				if (Array.isArray(bootstrap.players) && bootstrap.players.length > 0) {
					const { seedPlayersList } = await import("@/lib/utils/playersListCache");
					seedPlayersList(bootstrap.players);
				}
				set({
					filterData: {
						seasons: (bootstrap.seasons || []) as Array<{ season: string; startDate: string; endDate: string }>,
						teams: (bootstrap.teams || []) as Array<{ name: string }>,
						opposition: (bootstrap.opposition || []) as Array<{ name: string }>,
						oppositionClubs: (bootstrap.oppositionClubs || []) as Array<{ shortTeamName: string }>,
						competitions: (bootstrap.competitions || []) as Array<{ name: string; type: string }>,
					},
					isFilterDataLoaded: true,
				});
				return;
			}

			log("warn", `filter-bootstrap failed, falling back to parallel filter GETs: ${bootstrapResponse.status}`);

			const [seasonsResponse, teamsResponse, oppositionResponse, oppositionClubsResponse, competitionsResponse] =
				await Promise.all([
					retryFetch("/api/seasons", undefined, retryOptions),
					retryFetch("/api/teams", undefined, retryOptions),
					retryFetch("/api/opposition", undefined, retryOptions),
					retryFetch("/api/opposition-clubs", undefined, retryOptions),
					retryFetch("/api/competitions", undefined, retryOptions),
				]);

			const failed = [
				seasonsResponse,
				teamsResponse,
				oppositionResponse,
				oppositionClubsResponse,
				competitionsResponse,
			].find((response) => !response.ok);

			if (failed) {
				log("error", `Failed to load filter data: ${failed.status} ${failed.statusText}`);
				notifyNeo4jColdStartStillFailing();
				return;
			}

			const [seasons, teams, opposition, oppositionClubs, competitions] = await Promise.all([
				seasonsResponse.json(),
				teamsResponse.json(),
				oppositionResponse.json(),
				oppositionClubsResponse.json(),
				competitionsResponse.json(),
			]);

			set({
				filterData: {
					seasons: seasons.seasons || [],
					teams: teams.teams || [],
					opposition: opposition.opposition || [],
					oppositionClubs: oppositionClubs.oppositionClubs || [],
					competitions: competitions.competitions || [],
				},
				isFilterDataLoaded: true,
			});
		} catch (error) {
			log("error", "Failed to load filter data:", error);
			notifyNeo4jColdStartStillFailing();
		}
	},

	// TOTW cache actions
	cacheTOTWSeasons: (seasons: string[], currentSeason: string | null) => {
		set({
			cachedTOTWSeasons: {
				seasons,
				currentSeason,
			},
		});
	},

	cacheTOTWWeeks: (season: string, weeks: TOTWWeek[], currentWeek: number | null, latestGameweek?: string) => {
		const { cachedTOTWWeeks } = get();
		set({
			cachedTOTWWeeks: {
				...cachedTOTWWeeks,
				[season]: {
					weeks,
					currentWeek,
					latestGameweek,
				},
			},
		});
	},

	cacheTOTWWeekData: (season: string, week: number, totwData: WeeklyTOTW, players: TOTWPlayer[]) => {
		const { cachedTOTWWeekData } = get();
		const cacheKey = `${season}:${week}`;
		
		// Store in both old cache (for backward compatibility) and new page cache (with TTL)
		const pageCacheKey = generatePageCacheKey("totw", "totw", "week-data", { season, week });
		get().setCachedPageData(pageCacheKey, { totwData, players });
		
		set({
			cachedTOTWWeekData: {
				...cachedTOTWWeekData,
				[cacheKey]: {
					totwData,
					players,
				},
			},
		});
	},

	getCachedTOTWSeasons: () => {
		return get().cachedTOTWSeasons;
	},

	getCachedTOTWWeeks: (season: string) => {
		const { cachedTOTWWeeks } = get();
		return cachedTOTWWeeks[season] || null;
	},

	getCachedTOTWWeekData: (season: string, week: number) => {
		const { cachedTOTWWeekData } = get();
		const cacheKey = `${season}:${week}`;
		
		// Check page cache first (with TTL)
		const pageCacheKey = generatePageCacheKey("totw", "totw", "week-data", { season, week });
		const cached = get().getCachedPageData(pageCacheKey);
		if (cached) {
			// Return in TOTW format
			return {
				totwData: cached.data.totwData,
				players: cached.data.players,
			};
		}
		
		// Fallback to old cache (no TTL, but keep for backward compatibility)
		const totwCache = cachedTOTWWeekData[cacheKey];
		return totwCache || null;
	},

	// Players of the Month cache actions
	cachePOMSeasons: (seasons: string[]) => {
		set({
			cachedPOMSeasons: {
				seasons,
			},
		});
	},

	cachePOMMonths: (season: string, months: string[]) => {
		const { cachedPOMMonths } = get();
		set({
			cachedPOMMonths: {
				...cachedPOMMonths,
				[season]: months,
			},
		});
	},

	cachePOMPlayerStats: (season: string, month: string, playerName: string, stats: POMMonthPlayerStats) => {
		const { cachedPOMPlayerStats } = get();
		const cacheKey = `${season}:${month}:${playerName}`;
		set({
			cachedPOMPlayerStats: {
				...cachedPOMPlayerStats,
				[cacheKey]: stats,
			},
		});
	},

	getCachedPOMSeasons: () => {
		return get().cachedPOMSeasons;
	},

	getCachedPOMMonths: (season: string) => {
		const { cachedPOMMonths } = get();
		return cachedPOMMonths[season] || null;
	},

	getCachedPOMPlayerStats: (season: string, month: string, playerName: string) => {
		const { cachedPOMPlayerStats } = get();
		const cacheKey = `${season}:${month}:${playerName}`;
		return cachedPOMPlayerStats[cacheKey] || null;
	},

	setDataTableMode: (enabled: boolean) => {
		set({ shouldShowDataTable: enabled });
	},

	preloadStatsData: async () => {
		const { selectedPlayer, playerFilters, playerFiltersByPage, filterData } = get();
		
		if (!selectedPlayer || !filterData.teams || filterData.teams.length === 0) {
			return; // Can't preload without player or teams
		}

		const preloadPromises: Promise<void>[] = [];

		// Preload Player Stats data
		const playerFiltersForPreload = playerFiltersByPage["player-stats"] || playerFilters;
		if (selectedPlayer && playerFiltersForPreload) {
			// Preload seasonal stats (if all seasons selected)
			const allSeasonsSelected = playerFiltersForPreload.timeRange?.type === "allTime" ||
				(playerFiltersForPreload.timeRange?.type === "season" && 
				 filterData.seasons && 
				 playerFiltersForPreload.timeRange.seasons?.length === filterData.seasons.length);
			
			if (allSeasonsSelected) {
				preloadPromises.push(
					fetch("/api/player-seasonal-stats", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							playerName: selectedPlayer,
							filters: playerFiltersForPreload,
						}),
					})
						.then(res => res.ok ? res.json() : null)
						.then(data => {
							if (data) {
								const state = get();
								set({
									preloadedStatsData: {
										...state.preloadedStatsData,
										playerStats: {
											...state.preloadedStatsData.playerStats,
											seasonalStats: data.seasonalStats || [],
										},
									},
								});
							}
						})
						.catch(() => {})
				);
			}

			// Preload team stats (if all teams selected)
			const allTeamsSelected = !playerFiltersForPreload.teams || 
				playerFiltersForPreload.teams.length === 0 ||
				(playerFiltersForPreload.teams.length === filterData.teams.length);
			
			if (allTeamsSelected) {
				preloadPromises.push(
					fetch("/api/player-team-stats", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							playerName: selectedPlayer,
							filters: playerFiltersForPreload,
						}),
					})
						.then(res => res.ok ? res.json() : null)
						.then(data => {
							if (data) {
								const state = get();
								set({
									preloadedStatsData: {
										...state.preloadedStatsData,
										playerStats: {
											...state.preloadedStatsData.playerStats,
											teamStats: data.teamStats || [],
										},
									},
								});
							}
						})
						.catch(() => {})
				);
			}

			// Preload all stats data types in parallel
			// Monthly stats
			preloadPromises.push(
				fetch("/api/player-monthly-stats", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						playerName: selectedPlayer,
						filters: playerFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										monthlyStats: data.monthlyStats || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload opposition map (no filters needed)
			preloadPromises.push(
				fetch(`/api/player-oppositions-map?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										oppositionMap: data.oppositions || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload opposition performance (no filters needed)
			preloadPromises.push(
				fetch(`/api/player-opposition-performance?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										oppositionPerformance: data.performanceData || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload fantasy breakdown
			preloadPromises.push(
				fetch("/api/player-fantasy-breakdown", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						playerName: selectedPlayer,
						filters: playerFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										fantasyBreakdown: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload game details
			preloadPromises.push(
				fetch("/api/player-game-details", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						playerName: selectedPlayer,
						filters: playerFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										gameDetails: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload awards (no filters needed)
			preloadPromises.push(
				fetch(`/api/player-awards?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										awards: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload captain history (no filters needed)
			preloadPromises.push(
				fetch(`/api/captains/player-history?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										captainHistory: data.captaincies || [],
										totalCaptaincies: data.totalCaptaincies || 0,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload award history (no filters needed)
			preloadPromises.push(
				fetch(`/api/awards/player-history?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										awardHistory: data.awards || [],
										totalAwards: data.totalAwards || 0,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload fantasy breakdown
			preloadPromises.push(
				fetch("/api/player-fantasy-breakdown", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						playerName: selectedPlayer,
						filters: playerFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										fantasyBreakdown: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload opposition map
			preloadPromises.push(
				fetch(`/api/player-oppositions-map?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										oppositionMap: data.oppositions || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload opposition performance
			preloadPromises.push(
				fetch(`/api/player-opposition-performance?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										oppositionPerformance: data.oppositionPerformance || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload game details
			preloadPromises.push(
				fetch("/api/player-game-details", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						playerName: selectedPlayer,
						filters: playerFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										gameDetails: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload awards
			preloadPromises.push(
				fetch(`/api/player-awards?playerName=${encodeURIComponent(selectedPlayer)}`)
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									playerStats: {
										...state.preloadedStatsData.playerStats,
										awards: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);
		}

		// Preload Team Stats data
		const teamFiltersForPreload = playerFiltersByPage["team-stats"] || playerFilters;
		if (selectedPlayer && teamFiltersForPreload && filterData.teams && filterData.teams.length > 0) {
			// Get the most likely team to preload (first team or most played team)
			const cachedPlayerData = get().cachedPlayerData;
			const defaultTeam = cachedPlayerData?.playerData?.mostPlayedForTeam || filterData.teams[0]?.name;
			
			if (defaultTeam) {
				const apiFilters = {
					...teamFiltersForPreload,
					teams: [],
				};

				// Preload team data
				const { getCsrfHeaders } = await import("@/lib/middleware/csrf");
				const csrfHeaders = getCsrfHeaders();
				
				preloadPromises.push(
					fetch("/api/team-data-filtered", {
						method: "POST",
						headers: { 
							"Content-Type": "application/json",
							...csrfHeaders,
						},
						body: JSON.stringify({
							teamName: defaultTeam,
							filters: {
								...apiFilters,
								teams: [],
							},
						}),
					})
						.then(res => res.ok ? res.json() : null)
						.then(data => {
							if (data) {
								const state = get();
								set({
									preloadedStatsData: {
										...state.preloadedStatsData,
										teamStats: {
											...state.preloadedStatsData.teamStats,
											[`${defaultTeam}_teamData`]: data.teamData,
										},
									},
								});
							}
						})
						.catch(() => {})
				);

				// Preload top players
				preloadPromises.push(
					fetch("/api/top-players-stats", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							filters: apiFilters,
							statType: "appearances",
						}),
					})
						.then(res => res.ok ? res.json() : null)
						.then(data => {
							if (data) {
								const state = get();
								set({
									preloadedStatsData: {
										...state.preloadedStatsData,
										teamStats: {
											...state.preloadedStatsData.teamStats,
											[`${defaultTeam}_topPlayers`]: data.players || [],
										},
									},
								});
							}
						})
						.catch(() => {})
				);

				// Preload unique player stats
				preloadPromises.push(
					fetch("/api/unique-player-stats", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							teamName: defaultTeam,
							filters: apiFilters,
						}),
					})
						.then(res => res.ok ? res.json() : null)
						.then(data => {
							if (data) {
								const state = get();
								set({
									preloadedStatsData: {
										...state.preloadedStatsData,
										teamStats: {
											...state.preloadedStatsData.teamStats,
											[`${defaultTeam}_uniqueStats`]: data,
										},
									},
								});
							}
						})
						.catch(() => {})
				);
			}
		}

		// Preload Club Stats data
		const clubFiltersForPreload = playerFiltersByPage["club-stats"] || playerFilters;
		if (clubFiltersForPreload) {
			// Get CSRF headers
			const { getCsrfHeaders } = await import("@/lib/middleware/csrf");
			const csrfHeaders = getCsrfHeaders();
			
			// Preload club team data
			preloadPromises.push(
				fetch("/api/team-data-filtered", {
					method: "POST",
					headers: { 
						"Content-Type": "application/json",
						...csrfHeaders,
					},
					body: JSON.stringify({
						teamName: "Whole Club",
						filters: clubFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										teamData: data.teamData,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload top players
			preloadPromises.push(
				fetch("/api/top-players-stats", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						filters: clubFiltersForPreload,
						statType: "appearances",
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										topPlayers: data.players || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload team comparison
			preloadPromises.push(
				fetch("/api/team-seasonal-stats", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						teamName: "Whole Club",
						filters: clubFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										teamComparison: data.seasonalStats || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload player distribution
			preloadPromises.push(
				fetch("/api/club-player-distribution", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						filters: clubFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										playerDistribution: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload player tenure
			preloadPromises.push(
				fetch("/api/club-player-tenure", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						filters: clubFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										playerTenure: data.tenureData || [],
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload position stats (default to appearances if not specified)
			preloadPromises.push(
				fetch("/api/club-position-stats", {
					method: "POST",
					headers: { 
						"Content-Type": "application/json",
						...csrfHeaders,
					},
					body: JSON.stringify({
						filters: clubFiltersForPreload,
						statType: "appearances", // Default stat type for preload
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										positionStats: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload game details
			preloadPromises.push(
				fetch("/api/team-game-details", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						teamName: "Whole Club",
						filters: clubFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										gameDetails: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);

			// Preload unique player stats
			preloadPromises.push(
				fetch("/api/unique-player-stats", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						teamName: "Whole Club",
						filters: clubFiltersForPreload,
					}),
				})
					.then(res => res.ok ? res.json() : null)
					.then(data => {
						if (data) {
							const state = get();
							set({
								preloadedStatsData: {
									...state.preloadedStatsData,
									clubStats: {
										...state.preloadedStatsData.clubStats,
										uniquePlayerStats: data,
									},
								},
							});
						}
					})
					.catch(() => {})
			);
		}

		// Execute all preload requests in parallel (but don't wait for them)
		Promise.all(preloadPromises).catch(() => {
			// Silently fail - preloading is best effort
		});
	},

	getPreloadedData: (page: StatsSubPage, key: string) => {
		const { preloadedStatsData } = get();
		switch (page) {
			case "player-stats":
				return preloadedStatsData.playerStats[key] || null;
			case "team-stats":
				return preloadedStatsData.teamStats[key] || null;
			case "club-stats":
				return preloadedStatsData.clubStats[key] || null;
			default:
				return null;
		}
	},

	// Page data cache actions
	getCachedPageData: (pageKey: string) => {
		const { pageDataCache } = get();
		// Return stale entries too so cachedFetch can stale-while-revalidate
		return pageDataCache[pageKey] ?? null;
	},

	setCachedPageData: (pageKey: string, data: any) => {
		const { pageDataCache } = get();
		set({
			pageDataCache: {
				...pageDataCache,
				[pageKey]: {
					data,
					timestamp: Date.now(),
					ttl: CACHE_TTL,
				},
			},
		});
	},

	clearExpiredPageCache: () => {
		const { pageDataCache } = get();
		const now = Date.now();
		const validCache: Record<string, CachedPageData> = {};
		
		for (const [key, cached] of Object.entries(pageDataCache)) {
			if (isCacheValid(cached)) {
				validCache[key] = cached;
			}
		}
		
		set({ pageDataCache: validCache });
	},

	clearPageCache: (pageKey?: string) => {
		if (pageKey) {
			const { pageDataCache } = get();
			const { [pageKey]: removed, ...rest } = pageDataCache;
			set({ pageDataCache: rest });
		} else {
			set({ pageDataCache: {} });
		}
	},
}));
