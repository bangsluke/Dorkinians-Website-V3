import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// require('dotenv').config();

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
	testDir: './__tests__/e2e',
	/* Run tests in files sequentially to maintain order */
	fullyParallel: false,
	/* Fail the build on CI if you accidentally left test.only in the source code. */
	forbidOnly: !!process.env.CI,
	/* Retry on CI only */
	retries: process.env.CI ? 2 : 0,
	/* Default to 1 worker locally: parallel projects (chromium + Mobile Chrome) cause
	 * cascade failures (Target closed / timeouts) against a single Next prod server + Aura. */
	workers: process.env.CI ? 1 : Number(process.env.PLAYWRIGHT_WORKERS || 1),
	/* Reporter to use. See https://playwright.dev/docs/test-reporters */
	reporter: process.env.CI
		? [
				...(process.env.GITHUB_ACTIONS ? [['github' as const] as const] : []),
				['html', { outputFolder: '__tests__/e2e/playwright-report' }],
				['list'],
				['junit', { outputFile: '__tests__/artifacts/test-all/junit.xml' }],
		  ]
		: [
				['html', { outputFolder: '__tests__/e2e/playwright-report' }],
				['list'],
		  ],
	outputDir: '__tests__/e2e/test-results',
	/* Maximum time each test can run. */
	timeout: 60000,
	/* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
	use: {
		/* Base URL to use in actions like `await page.goto('/')`. */
		baseURL: process.env.WEBSITE_URL || process.env.BASE_URL || 'http://localhost:3000',
		/* Allow API request fixture against production when local Node cannot verify the cert chain. */
		ignoreHTTPSErrors: true,
		/* Every test starts with an empty browser, so the service worker would download its whole offline copy
		 * (about 270 files) each time: some 80,000 requests a run from one address, after which the deployed site
		 * stopped answering for minutes. Tests that are about the service worker or caching switch it back on. */
		serviceWorkers: 'block',
		/* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
		trace: 'on-first-retry',
		/* Screenshot on failure */
		screenshot: 'only-on-failure',
		/* Keep failure artifacts without recording every passing test video. */
		video: 'retain-on-failure',
		/* Maximum time each action such as `click()` can take. Defaults to 0 (no limit). */
		actionTimeout: 60000,
	},

	/* Configure projects for major browsers */
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] },
		},
		// Mobile viewport testing
		{
			name: 'Mobile Chrome',
			use: { ...devices['Pixel 7'] },
			/* Viewport-independent specs run once (chromium only). Every request in CI hits the shared
			 * deployed site from one runner IP; duplicating these (the load audit disables the HTTP cache
			 * and does repeated cold loads) only adds traffic late in the run, which is when the edge
			 * started refusing TLS handshakes (net::ERR_SSL_PROTOCOL_ERROR). The audit also writes a single
			 * AGENT_REPORT.md, so a second run just overwrote the desktop results. */
			testIgnore: ['**/08-api/**', '**/10-performance/**'],
		},
	],

	/* Run your local dev server before starting the tests */
	// webServer: {
	//   command: 'npm run dev',
	//   url: 'http://localhost:3000',
	//   reuseExistingServer: !process.env.CI,
	// },

	/* Global setup - clear section locks at start of each test run */
	globalSetup: require.resolve('./__tests__/e2e/utils/globalSetup.ts'),
});
