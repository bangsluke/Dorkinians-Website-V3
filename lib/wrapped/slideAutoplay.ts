export const WRAPPED_AUTOPLAY_MS = 15_000;
export const WRAPPED_AUTOPLAY_TICK_MS = 120;

export interface SlideAutoplayTick {
	remainingMs: number;
	timerPct: number;
	shouldAdvance: boolean;
}

export function remainingAfterElapsed(remainingAtStart: number, elapsedMs: number): number {
	return Math.max(0, remainingAtStart - elapsedMs);
}

export function remainingToTimerPct(remainingMs: number, autoplayMs: number = WRAPPED_AUTOPLAY_MS): number {
	if (autoplayMs <= 0) return 0;
	return Math.max(0, Math.min(100, (remainingMs / autoplayMs) * 100));
}

export function tickSlideAutoplay(
	remainingAtStart: number,
	elapsedMs: number,
	autoplayMs: number = WRAPPED_AUTOPLAY_MS,
): SlideAutoplayTick {
	const remainingMs = remainingAfterElapsed(remainingAtStart, elapsedMs);
	return {
		remainingMs,
		timerPct: remainingToTimerPct(remainingMs, autoplayMs),
		shouldAdvance: remainingMs <= 0,
	};
}

/** How long each slide stays up at the three speeds a visitor can pick from. */
export const WRAPPED_SPEEDS = { slow: 24_000, normal: WRAPPED_AUTOPLAY_MS, fast: 8_000 } as const;
export type WrappedSpeed = keyof typeof WRAPPED_SPEEDS;
const SPEED_KEY = "dorkinians-wrapped-speed";

export function readWrappedSpeed(): WrappedSpeed {
	try {
		const saved = window.localStorage.getItem(SPEED_KEY);
		return saved && Object.keys(WRAPPED_SPEEDS).includes(saved) ? (saved as WrappedSpeed) : "normal";
	} catch {
		return "normal";
	}
}

export function saveWrappedSpeed(speed: WrappedSpeed): void {
	try {
		window.localStorage.setItem(SPEED_KEY, speed);
	} catch {
		/* storage unavailable: it still holds for this visit */
	}
}

/** The same share of the slide is left after a change of speed, so the timer bar doesn't jump. */
export function remainingAtSpeed(remainingMs: number, from: WrappedSpeed, to: WrappedSpeed): number {
	return (remainingMs / WRAPPED_SPEEDS[from]) * WRAPPED_SPEEDS[to];
}
