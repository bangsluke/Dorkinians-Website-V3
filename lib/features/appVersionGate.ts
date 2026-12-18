import { useSyncExternalStore } from "react";
import { BUILD_APP_VERSION_RAW } from "@/lib/features/buildVersion";
import {
	compareAppVersions,
	FEATURE_GATE_BASELINE_VERSION,
	RELEASED_FEATURES,
	type ReleasedFeatureKey,
} from "@/lib/features/releasedFeatures";

/**
 * Tracks which app version this device has *accepted*, so new features wait for the in-app update.
 *
 * Pages and JS are fetched network-first, so a device always runs the newest deployed code even while an
 * update is waiting. The accepted version is what decides whether version-gated features show:
 * - Page not controlled by a service worker (first visit, no SW support): the device is on this build.
 * - Controlled page: the last version recorded here, or FEATURE_GATE_BASELINE_VERSION if none yet.
 * - It advances when the user applies an update (the reloaded build accepts itself), or when the update
 *   check finds nothing waiting.
 */
export const ACCEPTED_APP_VERSION_KEY = "dorkinians-accepted-app-version";
/** Set just before the post-update reload; the reloaded (new) build then accepts its own version. */
export const UPDATE_APPLIED_KEY = "dorkinians-update-applied";

/** Version this bundle was built with (package.json, injected by next.config.mjs). */
export const BUILD_APP_VERSION: string = BUILD_APP_VERSION_RAW?.trim() || "0.0.0";

let acceptedVersion: string | null = null;
const listeners = new Set<() => void>();

function readStored(): string | null {
	try {
		const v = window.localStorage.getItem(ACCEPTED_APP_VERSION_KEY);
		return v && v.trim() ? v.trim() : null;
	} catch {
		return null;
	}
}

function persist(version: string): void {
	try {
		window.localStorage.setItem(ACCEPTED_APP_VERSION_KEY, version);
	} catch {
		/* storage unavailable: the in-memory value still applies for this page */
	}
}

function consumeUpdateAppliedFlag(): boolean {
	try {
		if (window.localStorage.getItem(UPDATE_APPLIED_KEY) !== "1") return false;
		window.localStorage.removeItem(UPDATE_APPLIED_KEY);
		return true;
	} catch {
		return false;
	}
}

/** The user applied the waiting update; the page is about to reload into the new build. */
export function markUpdateApplied(): void {
	try {
		window.localStorage.setItem(UPDATE_APPLIED_KEY, "1");
	} catch {
		/* falls back to the post-reload update check marking the device up to date */
	}
}

function isControlledByServiceWorker(): boolean {
	return typeof navigator !== "undefined" && "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller);
}

/** The version this device has accepted, or null on the server. */
export function getAcceptedAppVersion(): string | null {
	if (typeof window === "undefined") return null;
	if (acceptedVersion == null) {
		const stored = readStored();
		if (consumeUpdateAppliedFlag() || !isControlledByServiceWorker()) {
			acceptedVersion = BUILD_APP_VERSION;
			persist(acceptedVersion);
		} else {
			acceptedVersion = stored ?? FEATURE_GATE_BASELINE_VERSION;
		}
	}
	return acceptedVersion;
}

/** Record that the device is now on `version`. Only moves forward. */
export function recordAcceptedAppVersion(version: string | null | undefined): void {
	if (typeof window === "undefined" || !version) return;
	const current = getAcceptedAppVersion();
	if (current && compareAppVersions(version, current) <= 0) return;
	acceptedVersion = version.trim();
	persist(acceptedVersion);
	for (const listener of listeners) listener();
}

/** The update check found nothing waiting: this device is on the build it is running. */
export function markDeviceUpToDate(): void {
	recordAcceptedAppVersion(BUILD_APP_VERSION);
}

export function isFeatureReleasedForDevice(key: ReleasedFeatureKey): boolean {
	const accepted = getAcceptedAppVersion();
	if (!accepted) return false;
	return compareAppVersions(accepted, RELEASED_FEATURES[key]) >= 0;
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

/** True once this device has accepted the version that introduced `key`. Always false during SSR/hydration. */
export function useFeatureRelease(key: ReleasedFeatureKey): boolean {
	return useSyncExternalStore(
		subscribe,
		() => isFeatureReleasedForDevice(key),
		() => false,
	);
}

/** Test-only: forget the cached value so the next read re-derives it. */
export function __resetAcceptedAppVersionForTests(): void {
	acceptedVersion = null;
	listeners.clear();
}
