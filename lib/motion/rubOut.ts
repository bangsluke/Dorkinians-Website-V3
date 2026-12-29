import { isMotionOn } from "@/lib/motion/preference";

type Mark = { el: HTMLElement; x: number; y: number };

/** Chalk that has been up for less than this was never drawn (app/chalk.css waits this long). */
const DRAWN_AFTER = 350;
const waiting = new Map<HTMLElement, Mark[]>();

/** What the chalk scrolls with, so the copy of it moves with the page. */
function scrollerOf(el: HTMLElement): HTMLElement {
	for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) {
		if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
	}
	return document.body;
}

/**
 * Called as a piece of a chalk loader is about to go. Leaves a copy of what is on screen where it was, and fades it
 * out over whatever has just loaded. Everything that goes in the same moment shares one layer.
 */
export function rubOut(from: HTMLElement, shownFor: number): void {
	if (shownFor < DRAWN_AFTER || !isMotionOn() || typeof from.animate !== "function") return;
	const pieces = Array.from(from.querySelectorAll<HTMLElement>(".chalk"));
	const scroller = pieces.length > 0 ? scrollerOf(from) : null;
	if (!scroller) return;
	const frame = scroller.getBoundingClientRect();
	for (const piece of pieces) {
		const at = piece.getBoundingClientRect();
		if (at.width === 0 || at.bottom < 0 || at.top > window.innerHeight) continue;
		const el = piece.cloneNode(true) as HTMLElement;
		Object.assign(el.style, { position: "absolute", inset: "auto", margin: "0", transform: "none", animation: "none", width: `${at.width}px`, height: `${at.height}px` });
		const mark = { el, x: at.left - frame.left + scroller.scrollLeft, y: at.top - frame.top + scroller.scrollTop };
		const marks = waiting.get(scroller);
		if (marks) marks.push(mark);
		else {
			waiting.set(scroller, [mark]);
			queueMicrotask(() => lay(scroller));
		}
	}
}

function lay(scroller: HTMLElement): void {
	const marks = waiting.get(scroller) ?? [];
	waiting.delete(scroller);
	if (!scroller.isConnected || marks.length === 0) return;
	const layer = document.createElement("div");
	layer.className = "chalk-rub";
	layer.setAttribute("aria-hidden", "true");
	for (const { el, x, y } of marks) {
		el.style.left = `${x}px`;
		el.style.top = `${y}px`;
		layer.append(el);
	}
	scroller.append(layer);
	const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: "ease-in", fill: "forwards" });
	const off = (): void => layer.remove();
	fade.onfinish = off;
	fade.oncancel = off;
}
