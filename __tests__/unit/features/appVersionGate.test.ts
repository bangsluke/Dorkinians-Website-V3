/**
 * @jest-environment jsdom
 */
// Builds inline package.json's version; pin it here so a local .env value cannot leak into the test.
jest.mock("@/lib/features/buildVersion", () => ({ BUILD_APP_VERSION_RAW: "3.6.1" }));

import {
	__resetAcceptedAppVersionForTests,
	ACCEPTED_APP_VERSION_KEY,
	BUILD_APP_VERSION,
	getAcceptedAppVersion,
	isFeatureReleasedForDevice,
	markDeviceUpToDate,
	markUpdateApplied,
	recordAcceptedAppVersion,
	UPDATE_APPLIED_KEY,
} from "@/lib/features/appVersionGate";
import { FEATURE_GATE_BASELINE_VERSION, RELEASED_FEATURES } from "@/lib/features/releasedFeatures";

function setController(controlled: boolean): void {
	Object.defineProperty(window.navigator, "serviceWorker", {
		configurable: true,
		value: { controller: controlled ? {} : null },
	});
}

describe("appVersionGate", () => {
	beforeEach(() => {
		window.localStorage.clear();
		__resetAcceptedAppVersionForTests();
	});

	test("a page not controlled by a service worker is on this build", () => {
		setController(false);
		expect(getAcceptedAppVersion()).toBe(BUILD_APP_VERSION);
		expect(window.localStorage.getItem(ACCEPTED_APP_VERSION_KEY)).toBe(BUILD_APP_VERSION);
	});

	test("an existing installed app with nothing recorded starts at the baseline, so new features wait", () => {
		setController(true);
		expect(getAcceptedAppVersion()).toBe(FEATURE_GATE_BASELINE_VERSION);
		expect(isFeatureReleasedForDevice("wrappedLiveBanner")).toBe(false);
	});

	test("accepting the update that introduced a feature releases it", () => {
		setController(true);
		window.localStorage.setItem(ACCEPTED_APP_VERSION_KEY, "3.6.0");
		expect(isFeatureReleasedForDevice("wrappedLiveBanner")).toBe(false);
		recordAcceptedAppVersion(RELEASED_FEATURES.wrappedLiveBanner);
		expect(isFeatureReleasedForDevice("wrappedLiveBanner")).toBe(true);
		expect(window.localStorage.getItem(ACCEPTED_APP_VERSION_KEY)).toBe(RELEASED_FEATURES.wrappedLiveBanner);
	});

	test("the accepted version never moves backwards", () => {
		setController(true);
		window.localStorage.setItem(ACCEPTED_APP_VERSION_KEY, "9.0.0");
		recordAcceptedAppVersion("3.6.1");
		expect(getAcceptedAppVersion()).toBe("9.0.0");
	});

	test("an update check with nothing waiting marks the device up to date", () => {
		setController(true);
		markDeviceUpToDate();
		expect(getAcceptedAppVersion()).toBe(BUILD_APP_VERSION);
	});
});

describe("appVersionGate after applying an update", () => {
	beforeEach(() => {
		window.localStorage.clear();
		__resetAcceptedAppVersionForTests();
	});

	test("the reloaded build accepts its own version once, then the flag is cleared", () => {
		setController(true);
		window.localStorage.setItem(ACCEPTED_APP_VERSION_KEY, "3.6.0");
		markUpdateApplied();
		__resetAcceptedAppVersionForTests(); // simulate the reload
		expect(getAcceptedAppVersion()).toBe("3.6.1");
		expect(isFeatureReleasedForDevice("wrappedLiveBanner")).toBe(true);
		expect(window.localStorage.getItem(UPDATE_APPLIED_KEY)).toBeNull();
	});
});
