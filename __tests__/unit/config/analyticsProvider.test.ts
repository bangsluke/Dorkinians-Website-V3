import {
	cloudflareBeaconConfig,
	parseAnalyticsProvider,
	providerIncludesCloudflare,
	providerIncludesUmami,
} from "@/lib/analytics/provider";

describe("analytics provider switch", () => {
	it("defaults to cloudflare when unset, blank or unknown", () => {
		expect(parseAnalyticsProvider(undefined)).toBe("cloudflare");
		expect(parseAnalyticsProvider("")).toBe("cloudflare");
		expect(parseAnalyticsProvider("plausible")).toBe("cloudflare");
	});

	it("accepts each provider, ignoring case and spaces", () => {
		expect(parseAnalyticsProvider("umami")).toBe("umami");
		expect(parseAnalyticsProvider(" Both ")).toBe("both");
		expect(parseAnalyticsProvider("NONE")).toBe("none");
		expect(parseAnalyticsProvider("cloudflare")).toBe("cloudflare");
	});

	it("turns the right scripts on for each value", () => {
		const table = {
			cloudflare: [true, false],
			umami: [false, true],
			both: [true, true],
			none: [false, false],
		} as const;
		for (const [provider, [cf, umami]] of Object.entries(table)) {
			const p = parseAnalyticsProvider(provider);
			expect(providerIncludesCloudflare(p)).toBe(cf);
			expect(providerIncludesUmami(p)).toBe(umami);
		}
	});

	it("builds the beacon config with SPA tracking on", () => {
		expect(JSON.parse(cloudflareBeaconConfig("abc123"))).toEqual({ token: "abc123", spa: true });
	});
});
