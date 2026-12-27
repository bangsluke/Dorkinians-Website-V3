/**
 * Version-gated features.
 *
 * Every new user-facing feature is registered here with the app version that introduces it, and its UI is
 * wrapped in `useFeatureRelease("<key>")` (or `isFeatureReleasedForDevice`). A device only sees the feature
 * once it has accepted that version via the in-app update (or is a fresh install already on it). Data and
 * stats are never gated: everyone gets the latest numbers, older devices just see them with the old features.
 *
 * Adding a feature:
 *   1. Bump `version` in package.json: prefer the smallest bump, a patch (e.g. 3.6.0 -> 3.6.1). Save minor or
 *      major bumps for bigger releases, and only when the user asks for one.
 *   2. Add `<key>: "<that version>"` below. Use the new version, never one already released.
 *   3. Gate the UI with `useFeatureRelease("<key>")`.
 *   4. Add a { version, notes } entry at the top of RELEASE_NOTES in config-and-release/releaseNotes.ts so the
 *      update toast and Settings have notes.
 * `npm run check:feature-version` (and the unit test) flag a registered feature whose version is not yet in
 * package.json, and recommend a bump when features are added without one.
 *
 * Entries can be deleted once every active device is comfortably past that version; the feature then just
 * shows for everyone.
 */
export const RELEASED_FEATURES = {
	/** Home Info Pop-up (components/home/InfoPopup.tsx), introduced for "Wrapped Now Live". Key kept for history. */
	wrappedLiveBanner: "3.6.1",
	/** "Include friendlies" checkbox under the profile's Open Wrapped links. */
	wrappedFriendliesToggle: "3.6.2",
	/** "Share stats" button and picture cards on Player Stats, the stats menu and Profile (components/stats/share). */
	shareStatsCard: "3.7.1",
	/** Animations across the site, and the switch for them in Settings (components/motion, lib/motion, app/motion.css). */
	matchdayMotion: "3.7.2",
	/** Slow, Normal and Fast for Wrapped moving through its slides by itself (components/wrapped/WrappedExperience.tsx). */
	wrappedSpeed: "3.7.2",
} as const satisfies Record<string, string>;

export type ReleasedFeatureKey = keyof typeof RELEASED_FEATURES;

/**
 * Version a device is assumed to be on when it is controlled by a service worker but has never recorded an
 * accepted version (it installed before version gating existed). Features newer than this wait for an update.
 */
export const FEATURE_GATE_BASELINE_VERSION = "3.6.0";

/** Numeric compare of dotted versions, ignoring a leading "v": -1, 0 or 1. Missing parts count as 0. */
export function compareAppVersions(a: string, b: string): number {
	const parts = (v: string): number[] =>
		v
			.trim()
			.replace(/^v/i, "")
			.split(".")
			.map((n) => Number.parseInt(n, 10) || 0);
	const pa = parts(a);
	const pb = parts(b);
	const len = Math.max(pa.length, pb.length);
	for (let i = 0; i < len; i++) {
		const d = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (d !== 0) return d < 0 ? -1 : 1;
	}
	return 0;
}

export function isValidAppVersion(v: string): boolean {
	return /^\d+\.\d+\.\d+$/.test(v.trim());
}
