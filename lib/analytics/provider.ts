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
