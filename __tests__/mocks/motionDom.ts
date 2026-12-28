/**
 * A pretend phone for testing animations in jsdom, which has no layout, no Element.animate and no canvas.
 * Import this first: the clock has to be a fake one before anything keeps hold of requestAnimationFrame.
 */
jest.useFakeTimers();

/** What the person's device is like. Reset before every test by `resetDevice`. */
export const device = { released: true, reduced: false, onScreen: true };

export type Move = { el: Element; keyframes: Keyframe[]; options: KeyframeAnimationOptions; finish: () => void; cancel: () => void; ended: boolean; finished: Promise<void> };
/** Every Element.animate call since the last reset. */
export const moves: Move[] = [];
/** How many times sparks or confetti have needed something to draw on. */
export const drawn = { canvases: 0 };
/** Entrances already seen "this visit". */
export const visited = new Set<string>();
const watching = new Set<{ el: Element; tell: () => void }>();

export const gate = {
	isFeatureReleasedForDevice: (): boolean => device.released,
	useFeatureRelease: (): boolean => device.released,
};
export const claimEntrance = (key: string): boolean => !visited.has(key) && Boolean(visited.add(key));

/** Sizes for elements that need a particular one. Everything else is a 300 by 40 strip, on or off the screen. */
export const boxes = new Map<Element, { left: number; top: number; width: number; height: number }>();
export const rect = (b: { left: number; top: number; width: number; height: number }): DOMRect => ({ ...b, x: b.left, y: b.top, right: b.left + b.width, bottom: b.top + b.height, toJSON: () => b }) as DOMRect;

export function resetDevice(): void {
	Object.assign(device, { released: true, reduced: false, onScreen: true });
	moves.length = 0;
	drawn.canvases = 0;
	visited.clear();
	boxes.clear();
	watching.clear();
	localStorage.clear();
	document.body.innerHTML = "";
}

/** The page scrolls until everything can be seen. */
export function scrollIntoSight(): void {
	device.onScreen = true;
	for (const w of [...watching]) w.tell();
}

const define = (on: object, name: string, value: unknown): void => {
	Object.defineProperty(on, name, { configurable: true, writable: true, value });
};

define(window, "matchMedia", (query: string) => ({ matches: query.includes("reduce") && device.reduced, addEventListener() {}, removeEventListener() {} }));
define(Element.prototype, "getBoundingClientRect", function (this: Element) {
	return rect(boxes.get(this) ?? { left: 10, top: device.onScreen ? 100 : 5000, width: 300, height: 40 });
});
define(Range.prototype, "getBoundingClientRect", function (this: Range) {
	return (this.startContainer.parentElement ?? document.body).getBoundingClientRect();
});
define(Element.prototype, "animate", function (this: Element, keyframes: Keyframe[], given: number | KeyframeAnimationOptions) {
	const options = typeof given === "number" ? { duration: given } : given;
	const end = (how: "onfinish" | "oncancel"): void => {
		if (move.ended) return;
		move.ended = true;
		clearTimeout(timer);
		move[how]?.();
		over();
	};
	let over = (): void => {};
	const finished = new Promise<void>((resolve) => (over = resolve));
	const move: Move & { onfinish?: () => void; oncancel?: () => void } = { el: this, keyframes, options, ended: false, finished, finish: () => end("onfinish"), cancel: () => end("oncancel") };
	const timer = setTimeout(move.finish, Number(options.duration ?? 0) + Number(options.delay ?? 0));
	moves.push(move);
	return move;
});
Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 20 });
Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 300 });
define(Element.prototype, "scrollIntoView", () => {});
define(Element.prototype, "scrollTo", () => {});
define(SVGElement.prototype, "getTotalLength", () => 100);
define(SVGElement.prototype, "getPointAtLength", (n: number) => ({ x: n, y: 0 }));
define(document, "elementFromPoint", () => null);
define(HTMLCanvasElement.prototype, "getContext", function (this: HTMLCanvasElement) {
	// The sparks set theirs up before it joins the page. One already in the page is a picture, like the corner flag.
	if (!this.isConnected) drawn.canvases += 1;
	return new Proxy({}, { get: () => () => {}, set: () => true });
});
define(globalThis, "ResizeObserver", class {
	observe() {}
	unobserve() {}
	disconnect() {}
});
define(globalThis, "CSS", { escape: (s: string) => s.replace(/[^\w-]/g, "\\$&") });
define(globalThis, "fetch", () => Promise.resolve({ ok: false, json: async () => ({}) }));
define(globalThis, "IntersectionObserver", class {
	private seen: { el: Element; tell: () => void }[] = [];
	constructor(private tell: (entries: { isIntersecting: boolean; target: Element; intersectionRatio: number }[]) => void) {}
	observe(el: Element) {
		const w = { el, tell: () => this.tell([{ isIntersecting: true, target: el, intersectionRatio: 1 }]) };
		this.seen.push(w);
		watching.add(w);
	}
	unobserve() {}
	disconnect() {
		this.seen.forEach((w) => watching.delete(w));
	}
});
