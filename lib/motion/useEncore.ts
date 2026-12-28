import { useEffect, useRef, type RefObject } from "react";

export const ENCORE_EVENT = "mo-encore";

/**
 * Runs `fn` when it is this section's turn to move again (see lib/motion/encore.ts). Mark the element with
 * `data-encore="name"`. What `fn` returns is called if the section leaves, its turn comes again, or someone taps it.
 */
export function useEncore(ref: RefObject<Element | null>, fn: () => (() => void) | void): void {
	const latest = useRef(fn);
	useEffect(() => {
		latest.current = fn;
	});
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let stop: (() => void) | void;
		const end = (): void => {
			stop?.();
			stop = undefined;
		};
		const go = (): void => {
			end();
			stop = latest.current();
		};
		el.addEventListener(ENCORE_EVENT, go);
		el.addEventListener("pointerdown", end, { capture: true });
		return () => {
			end();
			el.removeEventListener(ENCORE_EVENT, go);
			el.removeEventListener("pointerdown", end, true);
		};
	}, [ref]);
}
