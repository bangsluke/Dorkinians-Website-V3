import { NextRequest, NextResponse } from "next/server";
import { apiCache } from "@/lib/utils/apiCache";

/** Short enough that a finished seed shows within minutes without any purge. */
export const STATS_ROUTE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHEABLE_BODY_LENGTH = 4000;

type PostHandler = (request: NextRequest) => Promise<NextResponse>;

/** Same filters in a different order give the same key. Every filter list is a set of values, so order never matters. */
export function stableBodyKey(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stableBodyKey).sort().join(",")}]`;
	if (value && typeof value === "object") {
		const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined);
		return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableBodyKey(item)}`).sort().join(",")}}`;
	}
	return JSON.stringify(value) ?? "null";
}

/** Caches successful responses of a read-only stats POST route. Off under test, where mocks change between calls. */
export function withStatsCache(endpoint: string, handler: PostHandler, enabled = process.env.NODE_ENV !== "test"): PostHandler {
	return async (request) => {
		if (!enabled) return handler(request);

		let key: string;
		try {
			const body = await request.clone().text();
			if (body.length > MAX_CACHEABLE_BODY_LENGTH) return handler(request);
			key = `${endpoint}:POST:${stableBodyKey(JSON.parse(body))}`;
		} catch {
			return handler(request);
		}

		const cached = await apiCache.getAsync<Record<string, unknown>>(key);
		if (cached) return NextResponse.json(cached, { headers: { "X-Stats-Cache": "HIT" } });

		const response = await handler(request);
		if (response.status === 200) {
			await apiCache.setAsync(key, await response.clone().json(), STATS_ROUTE_TTL_MS);
		}
		return response;
	};
}
