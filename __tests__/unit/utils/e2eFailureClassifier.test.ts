// eslint-disable-next-line @typescript-eslint/no-require-imports
const { classifyPlaywrightFailures, isNetworkError } = require("../../scripts/e2eFailureClassifier");

const SAMPLE_OUTPUT = `
  1) [Mobile Chrome] › __tests__/e2e/06-settings/settings.spec.ts:179:6 › Settings Page Tests › 6.8. stat limitations

    Error: page.goto: net::ERR_SSL_PROTOCOL_ERROR at https://example.test/settings
    Call log:
      - navigating to "https://example.test/settings", waiting until "domcontentloaded"

    Error: page.waitForResponse: Test ended.

    Retry #1 ───────────────────────────────────────────────

    Error: page.goto: net::ERR_SSL_PROTOCOL_ERROR at https://example.test/settings

  2) [Mobile Chrome] › __tests__/e2e/08-api/api.spec.ts:6:6 › API Endpoint Tests › 8.1. chatbot api

    Error: apiRequestContext.post: write EPROTO 40BD:error:0A000438:SSL routines:ssl3_read_bytes:tlsv1 alert internal error

  3) [chromium] › __tests__/e2e/03-stats/gated-features.spec.ts:362:6 › Gated › teamStatsTeamRecordings

    Error: API returned 0 team recordings; #team-recordings must stay hidden.

  4) [Mobile Chrome] › __tests__/e2e/03-stats/stats.spec.ts:553:6 › Stats Page Tests › 3.18. nav links

    Error: expect(locator).toBeVisible() failed

  3 failed
    [Mobile Chrome] › __tests__/e2e/06-settings/settings.spec.ts:179:6 › Settings Page Tests › 6.8. stat limitations
    [Mobile Chrome] › __tests__/e2e/08-api/api.spec.ts:6:6 › API Endpoint Tests › 8.1. chatbot api
    [Mobile Chrome] › __tests__/e2e/03-stats/stats.spec.ts:553:6 › Stats Page Tests › 3.18. nav links
  1 flaky
    [chromium] › __tests__/e2e/03-stats/gated-features.spec.ts:362:6 › Gated › teamStatsTeamRecordings
  10 passed (1.0m)
`;

describe("e2eFailureClassifier", () => {
	it("recognises TLS / connection errors as network errors", () => {
		expect(isNetworkError("page.goto: net::ERR_SSL_PROTOCOL_ERROR at x")).toBe(true);
		expect(isNetworkError("write EPROTO ... SSL routines")).toBe(true);
		expect(isNetworkError("net::ERR_CONNECTION_RESET")).toBe(true);
		expect(isNetworkError("expect(locator).toBeVisible() failed")).toBe(false);
	});

	it("splits failed tests into network vs test failures and ignores flaky tests", () => {
		const result = classifyPlaywrightFailures(SAMPLE_OUTPUT);
		expect(result.total).toBe(3);
		expect(result.network.map((f: { title: string }) => f.title)).toEqual([
			expect.stringContaining("6.8. stat limitations"),
			expect.stringContaining("8.1. chatbot api"),
		]);
		expect(result.test.map((f: { title: string }) => f.title)).toEqual([expect.stringContaining("3.18. nav links")]);
	});

	it("handles ANSI colour codes and CRLF line endings", () => {
		const coloured = SAMPLE_OUTPUT.replace(/net::ERR_SSL_PROTOCOL_ERROR/g, "\u001b[31mnet::ERR_SSL_PROTOCOL_ERROR\u001b[39m").replace(
			/\n/g,
			"\r\n",
		);
		const result = classifyPlaywrightFailures(coloured);
		expect(result.network).toHaveLength(2);
		expect(result.test).toHaveLength(1);
	});
});
