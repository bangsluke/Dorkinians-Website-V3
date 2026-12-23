import { useNavigationStore, type MainPage, type StatsSubPage } from "@/lib/stores/navigation";
import { getCsrfHeaders } from "@/lib/middleware/csrf";
import { cachedFetch, generatePageCacheKey, isCacheValid } from "@/lib/utils/pageCache";

const MAX_PER_PAGE_VIEW = 6;
let used = 0;
let countedFor: string | null = null;

/** Data saver, slow connections and background tabs should never pay for a guess. */
export function shouldSkipPrefetch(): boolean {
	if (typeof navigator === "undefined" || typeof document === "undefined") return true;
	if (document.visibilityState === "hidden") return true;
	const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
	return !!connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "");
}

type Target = { cacheKey: string; endpoint: string; body?: Record<string, unknown> };

/** The first request each page makes, with the same cache key the page uses. */
function targetFor(page: MainPage | StatsSubPage): Target | null {
	const { playerFilters } = useNavigationStore.getState();
	if (page === "totw") {
		return { cacheKey: generatePageCacheKey("totw", "team-of-the-week", "current-week", {}), endpoint: "/api/totw/current-week" };
	}
	if (page === "club-stats" && playerFilters) {
		const body = { teamName: "Whole Club", filters: playerFilters };
		return { cacheKey: generatePageCacheKey("stats", "club-stats", "team-data-filtered", body), endpoint: "/api/team-data-filtered", body };
	}
	return null;
}

/** Fetch what someone is about to open. A tap during the prefetch joins the same request (see cachedFetch). */
export function prefetchPage(page: MainPage | StatsSubPage): void {
	const target = targetFor(page);
	if (!target || shouldSkipPrefetch()) return;

	const { getCachedPageData, setCachedPageData, currentMainPage, currentStatsSubPage } = useNavigationStore.getState();
	const view = `${currentMainPage}:${currentStatsSubPage}`;
	if (view !== countedFor) {
		countedFor = view;
		used = 0;
	}
	if (used >= MAX_PER_PAGE_VIEW || isCacheValid(getCachedPageData(target.cacheKey))) return;
	used++;

	void cachedFetch(target.endpoint, {
		method: target.body ? "POST" : "GET",
		body: target.body,
		headers: target.body ? getCsrfHeaders() : undefined,
		cacheKey: target.cacheKey,
		getCachedPageData,
		setCachedPageData,
	}).catch(() => {
		// Best effort: the page makes the request itself
	});
}
