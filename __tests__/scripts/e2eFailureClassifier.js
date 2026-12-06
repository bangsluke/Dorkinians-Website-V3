/**
 * Classifies Playwright failures from `playwright test` list-reporter output into
 * "network" (the runner could not reach the site at all: TLS / DNS / connection errors)
 * versus "test" (the site answered but an assertion or locator failed).
 *
 * Why: a mid-run edge/TLS outage against the deployed site (e.g. every request failing with
 * net::ERR_SSL_PROTOCOL_ERROR) makes dozens of tests fail at once and reads like a mass regression.
 * Surfacing the split tells the reader immediately whether to look at the app or the hosting.
 */

/** Errors that mean the request never got an HTTP response from the site. */
const NETWORK_ERROR_PATTERNS = [
	/net::ERR_SSL_[A-Z_]+/,
	/net::ERR_CONNECTION_[A-Z_]+/,
	/net::ERR_NAME_NOT_RESOLVED/,
	/net::ERR_INTERNET_DISCONNECTED/,
	/net::ERR_ADDRESS_UNREACHABLE/,
	/net::ERR_TIMED_OUT/,
	/net::ERR_TUNNEL_CONNECTION_FAILED/,
	/net::ERR_CERT_[A-Z_]+/,
	/\bEPROTO\b/,
	/\bECONNRESET\b/,
	/\bECONNREFUSED\b/,
	/\bENOTFOUND\b/,
	/\bEAI_AGAIN\b/,
	/\bETIMEDOUT\b/,
	/SSL routines/,
];

/** Error lines that are only knock-on effects of an earlier error in the same attempt. */
const KNOCK_ON_ERROR = /Test ended\.|Target page, context or browser has been closed/;

/** Strip ANSI colour codes so pattern matching works on raw CI logs. */
function stripAnsi(text) {
	return String(text || "").replace(/\u001b\[[0-9;]*m/g, "");
}

function isNetworkError(text) {
	return NETWORK_ERROR_PATTERNS.some((re) => re.test(text));
}

/** Titles listed under the end-of-run "  N failed" heading (excludes flaky and skipped). */
function parseFailedTitles(output) {
	const titles = new Set();
	const lines = output.split("\n");
	let inFailed = false;
	for (const line of lines) {
		if (/^\s{2}\d+ failed\s*$/.test(line)) {
			inFailed = true;
			continue;
		}
		if (inFailed) {
			const item = line.match(/^\s{4}(\[[^\]]+\] › .+?)\s*$/);
			if (item) {
				titles.add(item[1]);
				continue;
			}
			inFailed = false;
		}
	}
	return titles;
}

/**
 * Parse the numbered failure blocks ("  1) [project] › file:line › title") from list-reporter output.
 * Only tests in the final "N failed" list are classified; flaky tests (passed on retry) are ignored.
 * @returns {{ total: number, network: Array<{title: string}>, test: Array<{title: string}> }}
 */
function classifyPlaywrightFailures(rawOutput) {
	const output = stripAnsi(rawOutput).replace(/\r\n/g, "\n");
	const failedTitles = parseFailedTitles(output);

	const headerRe = /^\s{2}\d+\) (\[[^\]]+\] › .+?)\s*$/gm;
	const headers = [];
	let match;
	while ((match = headerRe.exec(output)) !== null) {
		headers.push({ title: match[1], start: match.index, bodyStart: headerRe.lastIndex });
	}

	// Blocks are printed more than once (GitHub reporter + list reporter); the last one wins.
	const bodies = new Map();
	for (let i = 0; i < headers.length; i++) {
		const end = i + 1 < headers.length ? headers[i + 1].start : output.length;
		bodies.set(headers[i].title, output.slice(headers[i].bodyStart, end));
	}

	const titles = failedTitles.size > 0 ? [...failedTitles] : [...bodies.keys()];
	const network = [];
	const testFailures = [];
	for (const title of titles) {
		const body = bodies.get(title) || "";
		const errorLines = body.split("\n").filter((line) => /^\s*Error:/.test(line) && !KNOCK_ON_ERROR.test(line));
		const allNetwork = errorLines.length > 0 && errorLines.every((line) => isNetworkError(line));
		(allNetwork ? network : testFailures).push({ title });
	}

	return { total: network.length + testFailures.length, network, test: testFailures };
}

module.exports = { classifyPlaywrightFailures, isNetworkError, stripAnsi, NETWORK_ERROR_PATTERNS };
