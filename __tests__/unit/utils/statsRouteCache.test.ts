import { NextRequest, NextResponse } from "next/server";
import { apiCache } from "@/lib/utils/apiCache";
import { stableBodyKey, withStatsCache } from "@/lib/utils/statsRouteCache";

const post = (body: unknown) => new NextRequest("http://localhost/api/x", { method: "POST", body: JSON.stringify(body) });

describe("withStatsCache", () => {
	beforeEach(() => apiCache.clear());

	it("answers the same filters once, whatever their order", async () => {
		const handler = jest.fn(async (request: NextRequest) => NextResponse.json({ echo: await request.json() }));
		const cached = withStatsCache("/api/x", handler, true);
		const first = await (await cached(post({ team: "1", seasons: ["a", "b"] }))).json();
		const second = await cached(post({ seasons: ["b", "a"], team: "1" }));
		expect(handler).toHaveBeenCalledTimes(1);
		expect(second.headers.get("X-Stats-Cache")).toBe("HIT");
		expect(await second.json()).toEqual(first);
	});

	it("keeps different filters and endpoints apart, and never stores an error", async () => {
		const handler = jest.fn(async () => NextResponse.json({ error: "x" }, { status: 500 }));
		const cached = withStatsCache("/api/x", handler, true);
		await cached(post({ team: "1" }));
		await cached(post({ team: "1" }));
		expect(handler).toHaveBeenCalledTimes(2);
		expect(stableBodyKey({ a: "1" })).not.toBe(stableBodyKey({ a: 1 }));
		expect(stableBodyKey({ a: ["x"], b: [] })).not.toBe(stableBodyKey({ a: [], b: ["x"] }));
	});
});
