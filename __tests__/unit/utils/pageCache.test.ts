import { cachedFetch, type CachedPageData } from "@/lib/utils/pageCache";

describe("cachedFetch", () => {
	const realFetch = global.fetch;
	afterEach(() => {
		global.fetch = realFetch;
	});

	const setup = (respond: () => Promise<Response>) => {
		const store: Record<string, CachedPageData> = {};
		const fetchMock = jest.fn(respond);
		global.fetch = fetchMock as unknown as typeof fetch;
		const get = () =>
			cachedFetch("/api/x", {
				cacheKey: "k",
				getCachedPageData: (key) => store[key] ?? null,
				setCachedPageData: (key, data) => {
					store[key] = { data, timestamp: Date.now(), ttl: 1000 };
				},
			});
		return { get, fetchMock };
	};

	it("shares one request between callers waiting at the same time", async () => {
		const { get, fetchMock } = setup(async () => new Response("{\"n\":1}"));
		expect(await Promise.all([get(), get(), get()])).toEqual([{ n: 1 }, { n: 1 }, { n: 1 }]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it("tries again after a failure instead of remembering it", async () => {
		const { get, fetchMock } = setup(async () => new Response("", { status: 500 }));
		await expect(Promise.all([get(), get()])).rejects.toThrow("500");
		await expect(get()).rejects.toThrow("500");
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});
});
