import { useEffect, useRef, useState, type UIEvent } from "react";

const TUCK_AT = 48;
const OPEN_AT = 4;

/**
 * Whether the top of a page should be tucked away. There is a gap between the two points, so it never flickers between
 * them, and a page too short to scroll without it keeps it: tucking it away would leave nothing to scroll back.
 */
export function tuckedAt(was: boolean, scrolled: number, spare: number): boolean {
	if (was) return scrolled > OPEN_AT;
	return scrolled > TUCK_AT && spare > 0;
}

/** Tucks the controls at the top of a page away once its scrolling part has moved, and brings them back at the top. */
export function useTuck(on: boolean): { tucked: boolean; onScrollCapture: (e: UIEvent) => void } {
	const [tucked, setTucked] = useState(false);
	const scroller = useRef<HTMLElement | null>(null);
	// The scrolling part is swapped for another when the numbers load again, and the new one starts at the top.
	useEffect(() => {
		if (tucked && scroller.current && !scroller.current.isConnected) setTucked(false);
	});
	const onScrollCapture = (e: UIEvent): void => {
		const el = e.target;
		if (!on || !(el instanceof HTMLElement) || !el.classList.contains("overflow-y-auto") || !el.classList.contains("flex-1")) return;
		scroller.current = el;
		setTucked((was) => tuckedAt(was, el.scrollTop, el.scrollHeight - el.clientHeight - 260));
	};
	return { tucked: on && tucked, onScrollCapture };
}
