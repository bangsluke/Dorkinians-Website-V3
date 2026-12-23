// Page data cache utility with 10-minute TTL
import type { MainPage, StatsSubPage, TOTWSubPage, ClubInfoSubPage } from "@/lib/stores/navigation";

export const CACHE_TTL = 10 * 60 * 1000; // 10 minutes in milliseconds

export interface CachedPageData {
	data: any;
	timestamp: number;
	ttl: number;
}

// Simple hash function for parameters
export function hashParams(params: Record<string, any>): string {
	// Sort keys for consistent hashing
	const sortedKeys = Object.keys(params).sort();
	const sortedParams: Record<string, any> = {};
	
	for (const key of sortedKeys) {
		const value = params[key];
		// Handle different value types
		if (value === null || value === undefined) {
			sortedParams[key] = null;
		} else if (typeof value === "object") {
			// Recursively hash nested objects
			sortedParams[key] = hashParams(value);
		} else {
			sortedParams[key] = value;
		}
	}
	
	// Create a simple hash from the stringified params
	const str = JSON.stringify(sortedParams);
	let hash = 0;
	for (let i = 0; i < str.length; i++) {
		const char = str.charCodeAt(i);
		hash = ((hash << 5) - hash) + char;
		hash = hash & hash; // Convert to 32-bit integer
	}
	return Math.abs(hash).toString(36);
}

// Generate cache key for page data
export function generatePageCacheKey(
	mainPage: MainPage,
	// "team-of-the-week" is a cache namespace used by TeamOfTheWeek, kept separate from the store's "totw" entries
	subPage: StatsSubPage | TOTWSubPage | ClubInfoSubPage | "team-of-the-week" | null,
	dataType: string,
	params?: Record<string, any>
): string {
	const parts: string[] = [mainPage];
	
	if (subPage) {
		parts.push(subPage);
	}
	
	parts.push(dataType);
	
	if (params && Object.keys(params).length > 0) {
		const paramsHash = hashParams(params);
		parts.push(paramsHash);
	}
	
	return parts.join(":");
}

// Check if cached data is still valid
export function isCacheValid(cachedData: CachedPageData | null): boolean {
	if (!cachedData) return false;
	
	const now = Date.now();
	const age = now - cachedData.timestamp;
	
	return age < cachedData.ttl;
}

const RATE_LIMIT_MAX_RETRIES = 2;
const RATE_LIMIT_DEFAULT_WAIT_MS = 2000;
const RATE_LIMIT_MAX_WAIT_MS = 60_000;

/** Wait implied by a 429's Retry-After header (seconds), bounded so a bad header cannot stall forever. */
export function getRetryAfterMs(response: Pick<Response, "headers">): number {
	const seconds = Number(response.headers.get("Retry-After"));
	if (!Number.isFinite(seconds) || seconds <= 0) return RATE_LIMIT_DEFAULT_WAIT_MS;
	return Math.min(seconds * 1000 + 250, RATE_LIMIT_MAX_WAIT_MS);
}

/** Requests in progress by cache key, so callers waiting at the same time share one. */
const inFlight = new Map<string, Promise<unknown>>();

// Cached fetch helper function (stale-while-revalidate when entry exists but TTL expired)
export async function cachedFetch<T = any>(
	endpoint: string,
	options: {
		method?: "GET" | "POST";
		body?: any;
		headers?: Record<string, string>;
		cacheKey: string;
		getCachedPageData: (key: string) => CachedPageData | null;
		setCachedPageData: (key: string, data: any) => void;
	}
): Promise<T> {
	const { method = "GET", body, headers, cacheKey, getCachedPageData, setCachedPageData } = options;

	const cached = getCachedPageData(cacheKey);
	const cacheFresh = isCacheValid(cached);

	const requestFresh = async (): Promise<T> => {
		const fetchOptions: RequestInit = {
			method,
			headers: {
				"Content-Type": "application/json",
				...headers,
			},
		};

		if (body && method === "POST") {
			fetchOptions.body = JSON.stringify(body);
		}

		let response = await fetch(endpoint, fetchOptions);

		// Rate limited (shared per-IP data API limit): wait out Retry-After and retry instead of failing the section.
		for (let attempt = 0; response.status === 429 && attempt < RATE_LIMIT_MAX_RETRIES; attempt++) {
			await new Promise((resolve) => setTimeout(resolve, getRetryAfterMs(response)));
			response = await fetch(endpoint, fetchOptions);
		}

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		const data = await response.json();
		setCachedPageData(cacheKey, data);
		return data as T;
	};

	const fetchFresh = (): Promise<T> => {
		const existing = inFlight.get(cacheKey) as Promise<T> | undefined;
		if (existing) return existing;
		const request = requestFresh().finally(() => inFlight.delete(cacheKey));
		inFlight.set(cacheKey, request);
		return request;
	};

	if (cached && cacheFresh) {
		return cached.data as T;
	}

	// Serve stale immediately and refresh in background (Club Information pattern)
	if (cached && !cacheFresh) {
		void fetchFresh().catch(() => {
			/* keep serving stale on background failure */
		});
		return cached.data as T;
	}

	return fetchFresh();
}
