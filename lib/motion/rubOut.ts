import { isMotionOn } from "@/lib/motion/preference";

type Box = { left: number; top: number; right: number; bottom: number };
type Mark = { el: HTMLElement; at: Box };

/** Chalk that has been up for less than this was never drawn (app/chalk.css waits this long). */
const DRAWN_AFTER = 350;
/** How long the chalk takes to go, and then how long the real thing takes to appear. One after the other, never both. */
export const RUB_MS = 170;
const APPEAR_MS = 130;

const waiting = new Map<HTMLElement, Mark[]>();
let clearAt = 0;

/** How much longer chalk is still being rubbed out. Entrances wait for this, so they never play underneath it. */
export function chalkLeft(): number {
	return Math.max(0, clearAt - performance.now());
}

/** What the chalk scrolls with, so the copy of it moves with the page. */
function scrollerOf(el: HTMLElement): HTMLElement {
	for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) {
		if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
	}
	return document.body;
}

const up = new Set<HTMLElement>();
/** Where each piece of chalk was when last looked at, and how far down the page was scrolled then. */
const spots = new WeakMap<Element, { at: Box; scrolled: number }>();
let looking: ReturnType<typeof setInterval> | undefined;

/** Reading only, so it costs one layout of the page at most. */
function look(): void {
	for (const from of up) {
		const scrolled = scrollerOf(from).scrollTop;
		for (const piece of Array.from(from.querySelectorAll(".chalk"))) spots.set(piece, { at: piece.getBoundingClientRect(), scrolled });
	}
}

/**
 * For a layout effect: call it as a piece of a loader goes up, and what it returns as it comes down. Where the chalk is
 * gets noted while it is up: by the time it comes down, whatever has loaded may already have pushed it out of place.
 */
export function chalkUp(from: HTMLElement): () => void {
	const since = performance.now();
	up.add(from);
	looking ??= setInterval(look, 120);
	return () => {
		up.delete(from);
		if (up.size === 0) {
			clearInterval(looking);
			looking = undefined;
		}
		rubOut(from, performance.now() - since);
	};
}

/**
 * Called as a piece of a chalk loader is about to go. Leaves a copy of what is on screen where it was, and rubs it out
 * before whatever has just loaded is shown there. Everything that goes in the same moment shares one layer.
 */
export function rubOut(from: HTMLElement, shownFor: number): void {
	if (shownFor < DRAWN_AFTER || !isMotionOn() || typeof from.animate !== "function") return;
	const pieces = Array.from(from.querySelectorAll<HTMLElement>(".chalk"));
	const scroller = pieces.length > 0 ? scrollerOf(from) : null;
	if (!scroller) return;
	for (const piece of pieces) {
		const seen = spots.get(piece);
		const was = seen?.at ?? piece.getBoundingClientRect();
		const moved = seen ? seen.scrolled - scroller.scrollTop : 0;
		const at = { left: was.left, right: was.right, top: was.top + moved, bottom: was.bottom + moved };
		if (at.right === at.left || at.bottom < 0 || at.top > window.innerHeight) continue;
		const el = piece.cloneNode(true) as HTMLElement;
		Object.assign(el.style, { position: "absolute", inset: "auto", margin: "0", transform: "none", animation: "none", maxWidth: "none", width: `${at.right - at.left}px`, height: `${at.bottom - at.top}px` });
		const mark = { el, at };
		clearAt = performance.now() + RUB_MS;
		const marks = waiting.get(scroller);
		if (marks) marks.push(mark);
		else {
			waiting.set(scroller, [mark]);
			queueMicrotask(() => lay(scroller));
		}
	}
}

const meets = (a: Box, b: Box): boolean => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
const same = (a: Box, b: Box): boolean => Math.abs(a.left - b.left) < 5 && Math.abs(a.top - b.top) < 5 && Math.abs(a.right - b.right) < 5 && Math.abs(a.bottom - b.bottom) < 5;

/** One loader took over from another: chalk that is in the same place again is left as it was, not rubbed out and redrawn. */
function carryOver(marks: Mark[]): Mark[] {
	const next = Array.from(document.querySelectorAll<HTMLElement>(".chalk")).filter((el) => !el.closest(".chalk-rub"));
	if (next.length === 0) return marks;
	const places = next.map((el) => ({ el, at: el.getBoundingClientRect() }));
	return marks.filter((mark) => {
		const again = places.find((p) => same(p.at, mark.at));
		if (again) again.el.style.animationDelay = "-1.2s";
		return !again;
	});
}

/** Holds back everything the chalk is still on top of. Headings beside it stay where they are. */
function holdBack(parent: Element, marks: Box[]): void {
	for (const el of Array.from(parent.children)) {
		if (!(el instanceof HTMLElement || el instanceof SVGElement) || el.classList.contains("chalk-rub")) continue;
		const at = el.getBoundingClientRect();
		const loose = at.width === 0 || at.height === 0;
		const under = marks.filter((m) => meets(m, at));
		if (!loose && under.length === 0) continue;
		// Go inside anything that is more than the piece itself: a card with its title, or a whole column.
		if (loose || (el instanceof HTMLElement && el.childElementCount > 0 && (at.height > window.innerHeight * 0.5 || el.querySelector("h1, h2, h3, h4, .chalk")))) {
			holdBack(el, loose ? marks : under);
			continue;
		}
		el.animate?.([{ opacity: 0 }, { opacity: 0, offset: RUB_MS / (RUB_MS + APPEAR_MS) }, {}], { duration: RUB_MS + APPEAR_MS });
	}
}

function lay(scroller: HTMLElement): void {
	const marks = carryOver(waiting.get(scroller) ?? []);
	waiting.delete(scroller);
	if (!scroller.isConnected || marks.length === 0) return;
	holdBack(
		scroller,
		marks.map((m) => m.at),
	);
	const layer = document.createElement("div");
	layer.className = "chalk-rub";
	layer.setAttribute("aria-hidden", "true");
	for (const { el, at } of marks) {
		el.style.left = `${at.left}px`;
		el.style.top = `${at.top}px`;
		layer.append(el);
	}
	// Placed from what scrolls, so it moves with the page.
	const loose = getComputedStyle(scroller).position === "static";
	if (loose) scroller.style.position = "relative";
	scroller.append(layer);
	// The pieces are placed by where they were on the screen: what scrolls may itself have moved as they went.
	const from = layer.getBoundingClientRect();
	layer.style.translate = `${-from.left}px ${-from.top}px`;
	const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: RUB_MS, easing: "ease-out", fill: "forwards" });
	const off = (): void => {
		layer.remove();
		if (loose && !scroller.querySelector(":scope > .chalk-rub")) scroller.style.position = "";
	};
	fade.onfinish = off;
	fade.oncancel = off;
}
