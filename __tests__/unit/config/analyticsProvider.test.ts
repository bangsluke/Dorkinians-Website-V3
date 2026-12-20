import {
	cloudflareBeaconConfig,
	cloudflareBeaconLoaderScript,
	DEFAULT_CF_PRODUCTION_HOSTS,
	parseAnalyticsProvider,
	parseProductionHosts,
	shouldLoadCloudflareBeacon,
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

	it("parses production hosts, falling back to the default", () => {
		expect(parseProductionHosts(undefined)).toEqual(["dorkiniansfcstats.co.uk"]);
		expect(parseProductionHosts(" ")).toEqual([...DEFAULT_CF_PRODUCTION_HOSTS]);
		expect(parseProductionHosts("https://www.Example.com/path, other.netlify.app")).toEqual(["example.com", "other.netlify.app"]);
	});

	it("only loads the beacon on a production host and never in an automated browser", () => {
		const hosts = ["dorkiniansfcstats.co.uk"];
		expect(shouldLoadCloudflareBeacon("dorkiniansfcstats.co.uk", false, hosts)).toBe(true);
		expect(shouldLoadCloudflareBeacon("www.dorkiniansfcstats.co.uk", undefined, hosts)).toBe(true);
		expect(shouldLoadCloudflareBeacon("dorkiniansfcstats.co.uk", true, hosts)).toBe(false);
		// The netlify.app address is where the E2E suite runs, so it isn't counted.
		expect(shouldLoadCloudflareBeacon("dorkinians-website-v3.netlify.app", false, hosts)).toBe(false);
		expect(shouldLoadCloudflareBeacon("deploy-preview-12--dorkinians-website-v3.netlify.app", false, hosts)).toBe(false);
		expect(shouldLoadCloudflareBeacon("localhost", false, hosts)).toBe(false);
	});

	it("builds a loader script that adds the beacon only when allowed", () => {
		const script = cloudflareBeaconLoaderScript("tok", ["example.com"]);
		const run = (hostname: string, webdriver: boolean) => {
			const appended: Array<Record<string, unknown>> = [];
			const el = { attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; } };
			const doc = { createElement: () => el, body: { appendChild: (n: Record<string, unknown>) => appended.push(n) } };
			new Function("navigator", "location", "document", script)({ webdriver }, { hostname }, doc);
			return appended as unknown as Array<typeof el & { src: string }>;
		};
		const added = run("www.example.com", false);
		expect(added).toHaveLength(1);
		expect(added[0].src).toBe("https://static.cloudflareinsights.com/beacon.min.js");
		expect(JSON.parse(added[0].attrs["data-cf-beacon"])).toEqual({ token: "tok", spa: true });
		expect(run("example.com", true)).toHaveLength(0);
		expect(run("deploy-preview-1--example.com", false)).toHaveLength(0);
	});
});
