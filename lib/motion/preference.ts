"use client";

import { useSyncExternalStore } from "react";
import { isFeatureReleasedForDevice, useFeatureRelease } from "@/lib/features/appVersionGate";

/**
 * Who gets animation, in one place.
 *
 * - `useMatchday()`: this device has accepted the release that introduced the new look. Gate new UI on this.
 * - `useMotionOn()`: as above, and the visitor has not asked for less movement (Settings > Animations, or
 *   the phone's own "reduce motion" setting). Gate movement on this; show the finished state otherwise.
 */
export type MotionLevel = "full" | "calm";

export const MOTION_LEVEL_KEY = "dorkinians-motion-level";
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

const listeners = new Set<() => void>();
let memoryLevel: MotionLevel | null = null;

export function getMotionLevel(): MotionLevel {
	if (memoryLevel) return memoryLevel;
	try {
		memoryLevel = window.localStorage.getItem(MOTION_LEVEL_KEY) === "calm" ? "calm" : "full";
	} catch {
		memoryLevel = "full";
	}
	return memoryLevel;
}

export function setMotionLevel(level: MotionLevel): void {
	memoryLevel = level;
	try {
		window.localStorage.setItem(MOTION_LEVEL_KEY, level);
	} catch {
		/* storage unavailable: the choice still holds for this page */
	}
	for (const l of listeners) l();
}

function subscribeLevel(cb: () => void): () => void {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
}

function reducedQuery(): MediaQueryList | null {
	return typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(REDUCED_QUERY) : null;
}

function subscribeReduced(cb: () => void): () => void {
	const mq = reducedQuery();
	mq?.addEventListener?.("change", cb);
	return () => mq?.removeEventListener?.("change", cb);
}

export function useMotionLevel(): MotionLevel {
	return useSyncExternalStore(subscribeLevel, getMotionLevel, () => "full" as MotionLevel);
}

export function usePrefersReducedMotion(): boolean {
	return useSyncExternalStore(
		subscribeReduced,
		() => reducedQuery()?.matches ?? false,
		() => false,
	);
}

export function useMatchday(): boolean {
	return useFeatureRelease("matchdayMotion");
}

export function useMotionOn(): boolean {
	const released = useMatchday();
	const level = useMotionLevel();
	const reduced = usePrefersReducedMotion();
	return released && level === "full" && !reduced;
}

/** Same answer as useMotionOn, for event handlers and effects. */
export function isMotionOn(): boolean {
	if (typeof window === "undefined") return false;
	return isFeatureReleasedForDevice("matchdayMotion") && getMotionLevel() === "full" && !(reducedQuery()?.matches ?? false);
}

/** Test-only. */
export function __resetMotionLevelForTests(): void {
	memoryLevel = null;
}
