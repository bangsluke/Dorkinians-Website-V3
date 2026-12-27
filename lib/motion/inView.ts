/**
 * Whether enough of a section can be seen for its entrance to start. Most of a short one, or about a third of the
 * scrolling area for a tall one: a sliver at the bottom edge would play before anyone had scrolled to it.
 * One whose top has already gone by (`past`) starts with whatever is left, rather than staying blank.
 */
export function enoughShowing(shown: number, height: number, area: number, past = false): boolean {
	return height > 0 && shown > 0 && shown >= Math.min(height * 0.6, area * 0.3, past ? 24 : Infinity) - 1;
}

/** How much of `el` shows once everything it scrolls inside has cut it off, and the height of that window. */
export function onScreen(el: HTMLElement): { shown: number; height: number; area: number; past: boolean } {
	const r = el.getBoundingClientRect();
	let top = 0;
	let bottom = window.innerHeight;
	for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
		if (getComputedStyle(up).overflowY === "visible") continue;
		const box = up.getBoundingClientRect();
		// Only things that scroll make a window; a rounded card that clips its corners is as tall as its content.
		if (up.scrollHeight <= up.clientHeight + 4) continue;
		top = Math.max(top, box.top);
		bottom = Math.min(bottom, box.bottom);
	}
	return { shown: Math.max(0, Math.min(r.bottom, bottom) - Math.max(r.top, top)), height: r.height, area: Math.max(0, bottom - top), past: r.top < top - 1 };
}
