"use client";

import { RefObject, useLayoutEffect } from "react";

const EDGE_GAP = 8;

type Options = {
	/** Pointer arrow inside the pop-up: moved the opposite way so it still points at its anchor. */
	arrowRef?: RefObject<HTMLElement | null>;
	/**
	 * The button a dropdown opens from. When the dropdown would run off the bottom of the screen and there
	 * is room above the button, it opens upwards instead of being pushed over the button.
	 */
	anchorRef?: RefObject<HTMLElement | null>;
	/** Anything that changes when the pop-up is moved (e.g. its top/left on scroll), to re-measure. */
	positionKey?: unknown;
};

/**
 * Keeps an absolutely or fixed positioned pop-up (hint box, dropdown) inside the viewport. It measures the
 * pop-up after render, before paint, and nudges it with margins, so it does not fight Tailwind's translate
 * utilities or framer-motion transforms.
 *
 * @param active Measure while this is true (pass the "is open" flag).
 */
export function useKeepInViewport(ref: RefObject<HTMLElement | null>, active: boolean, options: Options = {}) {
	const { arrowRef, anchorRef, positionKey } = options;
	useLayoutEffect(() => {
		if (!active) return;
		const el = ref.current;
		if (!el) return;

		const apply = () => {
			el.style.marginLeft = "";
			el.style.marginTop = "";
			if (arrowRef?.current) arrowRef.current.style.marginLeft = "";

			const rect = el.getBoundingClientRect();
			const vw = window.innerWidth;
			const vh = window.innerHeight;

			let dx = 0;
			if (rect.right > vw - EDGE_GAP) dx = vw - EDGE_GAP - rect.right;
			if (rect.left + dx < EDGE_GAP) dx = EDGE_GAP - rect.left;

			let dy = 0;
			if (rect.bottom > vh - EDGE_GAP) {
				const anchor = anchorRef?.current?.getBoundingClientRect();
				const gap = anchor ? rect.top - anchor.bottom : 0;
				const flippedTop = anchor ? anchor.top - gap - rect.height : -1;
				// Open above the anchor if it fits there; otherwise slide up just enough to fit.
				dy = anchor && flippedTop >= EDGE_GAP ? flippedTop - rect.top : vh - EDGE_GAP - rect.bottom;
			}
			if (rect.top + dy < EDGE_GAP) dy = EDGE_GAP - rect.top;

			if (dx) el.style.marginLeft = `${dx}px`;
			if (dy) el.style.marginTop = `${dy}px`;
			if (dx && arrowRef?.current) arrowRef.current.style.marginLeft = `${-dx}px`;
		};

		apply();
		// Entry animations (y offsets, scale) can change the measured box a frame later.
		const raf = requestAnimationFrame(apply);
		window.addEventListener("resize", apply);
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener("resize", apply);
		};
	}, [ref, active, arrowRef, anchorRef, positionKey]);
}
