/**
 * Which analytics provider the site uses: Cloudflare Web Analytics, Umami, both, or none.
 *
 * Set by NEXT_PUBLIC_ANALYTICS_PROVIDER (inlined at build time, so a change needs a redeploy).
 * A missing or unknown value counts as "cloudflare".
 *
 * Umami code is kept, not removed: setting this to "umami" (or "both") brings the Umami script and
 * `trackEvent` custom events back with no code change. See docs/CLOUDFLARE_ANALYTICS_PLAN.md.
 */
export type AnalyticsProvider = "cloudflare" | "umami" | "both" | "none";

const PROVIDERS: readonly AnalyticsProvider[] = ["cloudflare", "umami", "both", "none"];

export function parseAnalyticsProvider(value: string | undefined | null): AnalyticsProvider {
	const v = (value ?? "").trim().toLowerCase();
	return (PROVIDERS as readonly string[]).includes(v) ? (v as AnalyticsProvider) : "cloudflare";
}

export function providerIncludesCloudflare(provider: AnalyticsProvider): boolean {
	return provider === "cloudflare" || provider === "both";
}

export function providerIncludesUmami(provider: AnalyticsProvider): boolean {
	return provider === "umami" || provider === "both";
}

export const analyticsProvider: AnalyticsProvider = parseAnalyticsProvider(process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER);

/** Cloudflare Web Analytics beacon on (it also needs NEXT_PUBLIC_CF_BEACON_TOKEN). */
export const cloudflareAnalyticsEnabled = providerIncludesCloudflare(analyticsProvider);

/** Umami script on (it also needs the NEXT_PUBLIC_UMAMI_* variables). featureFlags.umamiAnalytics still forces it on. */
export const umamiAnalyticsEnabled = providerIncludesUmami(analyticsProvider);

export const CLOUDFLARE_BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";

/** The data-cf-beacon attribute value. spa: true counts client-side route changes as page views. */
export function cloudflareBeaconConfig(token: string): string {
	return JSON.stringify({ token, spa: true });
}

/** The host(s) whose visits count. Deploy previews, branch deploys and localhost are left out. */
export const DEFAULT_CF_PRODUCTION_HOSTS: readonly string[] = ["dorkiniansfcstats.co.uk"];

/** Comma-separated hosts (NEXT_PUBLIC_CF_PRODUCTION_HOST), lower-cased, without www. Empty means the default. */
export function parseProductionHosts(value: string | undefined | null): string[] {
	const hosts = (value ?? "")
		.split(",")
		.map((h) => normaliseHost(h))
		.filter(Boolean);
	return hosts.length ? hosts : [...DEFAULT_CF_PRODUCTION_HOSTS];
}

function normaliseHost(value: string): string {
	return value
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\//, "")
		.replace(/[/?#:].*$/, "")
		.replace(/^www\./, "");
}

/**
 * Whether this page load should send the beacon: only on a production host, and never in an automated browser
 * (Playwright, Puppeteer and Lighthouse set navigator.webdriver), so the E2E suite against production isn't counted.
 */
export function shouldLoadCloudflareBeacon(hostname: string, webdriver: boolean | undefined, hosts: readonly string[]): boolean {
	if (webdriver) return false;
	return hosts.includes(normaliseHost(hostname));
}

/**
 * Inline script that adds the beacon only when shouldLoadCloudflareBeacon would say yes. It runs before the beacon
 * exists, so the check has to happen in the browser rather than at render time.
 */
export function cloudflareBeaconLoaderScript(token: string, hosts: readonly string[]): string {
	const js = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");
	return `(function(){try{if(navigator.webdriver)return;var h=location.hostname.toLowerCase().replace(/^www\\./,"");if(${js(hosts)}.indexOf(h)<0)return;var s=document.createElement("script");s.defer=true;s.src=${js(CLOUDFLARE_BEACON_SRC)};s.setAttribute("data-cf-beacon",${js(cloudflareBeaconConfig(token))});document.body.appendChild(s);}catch(e){}})();`;
}

export const cloudflareProductionHosts: string[] = parseProductionHosts(process.env.NEXT_PUBLIC_CF_PRODUCTION_HOST);
