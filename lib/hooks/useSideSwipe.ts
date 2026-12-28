import { useRef, type TouchEvent as ReactTouchEvent } from "react";

/** Things that use a sideways movement themselves. */
const BUSY = "[data-filter-pills-container], [data-no-swipe], input, textarea, select, canvas, .gm-style, [role='listbox'], [role='dialog']";

/** Which way a finished swipe goes: 1 for the next page, -1 for the previous one, 0 when it was a scroll or a wobble. */
export function swipeDirection(offset: { x: number; y: number }): -1 | 0 | 1 {
	if (Math.abs(offset.x) <= 50 || Math.abs(offset.x) < Math.abs(offset.y) * 2) return 0;
	return offset.x < 0 ? 1 : -1;
}

/**
 * Swipe sideways to change sub-page. The page itself never moves with the finger, so it always sits at exactly
 * full width. Spread the result on an element that has the `side-swipe` class.
 */
export function useSideSwipe(next: () => void, previous: () => void) {
	const from = useRef<{ x: number; y: number } | null>(null);
	return {
		onTouchStart: (event: ReactTouchEvent<HTMLElement>): void => {
			const target = event.target as HTMLElement;
			from.current = null;
			// Two fingers is a pinch.
			if (event.touches.length !== 1 || target.closest(BUSY)) return;
			// Leave anything that scrolls sideways itself (wide tables) alone.
			for (let el: HTMLElement | null = target; el && el !== event.currentTarget; el = el.parentElement) {
				if (el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return;
			}
			from.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
		},
		onTouchEnd: (event: ReactTouchEvent<HTMLElement>): void => {
			const start = from.current;
			const end = event.changedTouches[0];
			from.current = null;
			if (!start || !end) return;
			const way = swipeDirection({ x: end.clientX - start.x, y: end.clientY - start.y });
			if (way === 1) next();
			else if (way === -1) previous();
		},
	};
}
