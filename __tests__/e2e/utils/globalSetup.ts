import { FullConfig, request } from '@playwright/test';
import { clearSectionLocks } from './testHelpers';

const PREFLIGHT_ATTEMPTS = 4;
const PREFLIGHT_BACKOFF_MS = [5_000, 15_000, 30_000];

/**
 * Confirm the site under test answers over HTTP(S) before running ~280 tests against it.
 * Without this, an unreachable site (TLS/edge outage, DNS, cold deploy) shows up as dozens of
 * identical page.goto failures ~20 minutes later. Retries with backoff ride out short blips.
 * Set E2E_SKIP_PREFLIGHT=true to bypass (e.g. when starting a local server in parallel).
 */
async function preflightSite(baseURL: string): Promise<void> {
	let lastError = '';
	for (let attempt = 1; attempt <= PREFLIGHT_ATTEMPTS; attempt++) {
		// Same TLS leniency as the tests (playwright.config ignoreHTTPSErrors).
		const ctx = await request.newContext({ baseURL, ignoreHTTPSErrors: true });
		try {
			const res = await ctx.get('/', { timeout: 30_000, maxRedirects: 5 });
			if (res.status() < 500) {
				if (attempt > 1) console.log(`[e2e preflight] Site reachable on attempt ${attempt} (HTTP ${res.status()}).`);
				return;
			}
			lastError = `HTTP ${res.status()}`;
		} catch (err) {
			lastError = err instanceof Error ? err.message.split('\n')[0] : String(err);
		} finally {
			await ctx.dispose();
		}
		if (attempt < PREFLIGHT_ATTEMPTS) {
			const wait = PREFLIGHT_BACKOFF_MS[attempt - 1] ?? 30_000;
			console.warn(`[e2e preflight] Attempt ${attempt}/${PREFLIGHT_ATTEMPTS} failed (${lastError}); retrying in ${wait / 1000}s.`);
			await new Promise((resolve) => setTimeout(resolve, wait));
		}
	}
	throw new Error(
		`[e2e preflight] Site under test is unreachable after ${PREFLIGHT_ATTEMPTS} attempts: ${lastError}. ` +
			`This is a hosting/network problem (not a test failure). Check the deploy and WEBSITE_URL, then re-run.`,
	);
}

async function globalSetup(config: FullConfig) {
	// Clear section locks at the start of each test run
	clearSectionLocks();

	if (process.env.E2E_SKIP_PREFLIGHT === 'true') return;
	const baseURL = config.projects[0]?.use?.baseURL;
	if (baseURL) await preflightSite(baseURL);
}

export default globalSetup;
