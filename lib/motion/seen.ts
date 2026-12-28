/**
 * What this device has already seen, so celebrations play once and only for real changes.
 * The first sighting of anything just sets the baseline: nothing is celebrated for being new to the device.
 */
const PREFIX = "dorkinians-seen:";

export function readSeen<T>(key: string): T | null {
	try {
		const raw = window.localStorage.getItem(PREFIX + key);
		return raw ? (JSON.parse(raw) as T) : null;
	} catch {
		return null;
	}
}

export function writeSeen(key: string, value: unknown): void {
	try {
		window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
	} catch {
		/* storage unavailable: the moment may play again, which is harmless */
	}
}

/** Entrances play once per visit: this resets when the page is reloaded. */
const playedThisVisit = new Set<string>();

/** True the first time it is asked about `key` in this visit. */
export function claimEntrance(key: string): boolean {
	if (playedThisVisit.has(key)) return false;
	playedThisVisit.add(key);
	return true;
}

let replays = 0;

/** A number never used before in this visit. Put it in a play key to make an entrance run again. */
export function nextReplay(): number {
	replays += 1;
	return replays;
}

export type StatSnapshot = Record<string, number>;
export type StatGain = { key: string; from: number; to: number; gain: number };

/** Stats that went up since the snapshot. Drops (a corrected result, say) are not called out. */
export function statGains(previous: StatSnapshot | null, current: StatSnapshot): StatGain[] {
	if (!previous) return [];
	return Object.entries(current).flatMap(([key, to]) => {
		const from = previous[key];
		return typeof from === "number" && Number.isFinite(from) && Number.isFinite(to) && to > from
			? [{ key, from, to, gain: to - from }]
			: [];
	});
}

export const BADGE_TIERS = ["bronze", "silver", "gold", "diamond"] as const;

export function badgeTierIndex(tier: string | null | undefined): number {
	return BADGE_TIERS.indexOf((tier ?? "").toLowerCase() as (typeof BADGE_TIERS)[number]);
}

/** Badges at a higher tier than last seen (or not held before). Empty until there is a baseline. */
export function newBadges(previous: Record<string, string> | null, current: Record<string, string>): { badgeKey: string; from: string | null; to: string }[] {
	if (!previous) return [];
	return Object.entries(current).flatMap(([badgeKey, to]) => {
		const from = previous[badgeKey] ?? null;
		return badgeTierIndex(to) > badgeTierIndex(from) ? [{ badgeKey, from, to }] : [];
	});
}

export type SeenRecord = { holder: string; value: string };

/** Records whose value has changed since last seen, with what they replaced. */
export function changedRecords(previous: Record<string, SeenRecord> | null, current: Record<string, SeenRecord>): Record<string, SeenRecord> {
	if (!previous) return {};
	const out: Record<string, SeenRecord> = {};
	for (const [id, now] of Object.entries(current)) {
		const before = previous[id];
		if (before && before.value !== now.value) out[id] = before;
	}
	return out;
}

/** Local calendar day, for things that play on the first visit of the day. */
export function localDayKey(now: Date): string {
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
