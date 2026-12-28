import { lastPressed } from "@/lib/motion/flight";
import { isMotionOn } from "@/lib/motion/preference";

const GROW_MS = 460;
const SHRINK_MS = 340;
const GROW_EASE = "cubic-bezier(.22,1,.36,1)";
const SHRINK_EASE = "cubic-bezier(.6,0,.3,1)";

export type Grown = { from: HTMLElement; rect: DOMRect };

const usable = (r: DOMRect): boolean => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;

/** Full-screen pop-ups open like a window from the row. Small ones in the middle of the screen swell out of it. */
function partOf(dialog: HTMLElement): { el: HTMLElement; full: boolean } {
	const child = dialog.firstElementChild instanceof HTMLElement ? dialog.firstElementChild : null;
	const small = (el: HTMLElement): boolean => el.offsetWidth < window.innerWidth * 0.94 || el.offsetHeight < window.innerHeight * 0.94;
	if (small(dialog)) return { el: dialog, full: false };
	return child && small(child) ? { el: child, full: false } : { el: dialog, full: true };
}

/** First and last frame of the move between `rect` and the pop-up in its place. */
export function frames(rect: { left: number; top: number; width: number; height: number }, place: { left: number; top: number; width: number; height: number }, full: boolean): [Keyframe, Keyframe] {
	if (full) {
		const inset = [rect.top - place.top, place.left + place.width - rect.left - rect.width, place.top + place.height - rect.top - rect.height, rect.left - place.left].map((n) => `${Math.max(0, Math.round(n))}px`);
		return [{ clipPath: `inset(${inset.join(" ")} round 12px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }];
	}
	const x = rect.left + rect.width / 2 - place.left - place.width / 2;
	const y = rect.top + rect.height / 2 - place.top - place.height / 2;
	const scale = Math.min(1, Math.max(0.15, Math.min(rect.width / place.width, rect.height / place.height)));
	return [{ transform: `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${scale.toFixed(3)})` }, { transform: "none" }];
}

/** A yellow edge that travels with the pop-up as it opens or closes. */
function edge(from: DOMRect, to: DOMRect, duration: number, easing: string): void {
	const line = document.createElement("div");
	line.className = "mo-grow-edge";
	line.setAttribute("aria-hidden", "true");
	const at = (r: DOMRect) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
	document.body.append(line);
	const run = line.animate([{ ...at(from), opacity: 1 }, { opacity: 1, offset: 0.75 }, { ...at(to), opacity: 0 }], { duration, easing, fill: "both" });
	run.onfinish = () => line.remove();
	run.oncancel = () => line.remove();
}

/** Opens `dialog` out of whatever was just tapped. Null when nothing was, or it should not move. */
export function growFrom(dialog: HTMLElement): Grown | null {
	const press = lastPressed();
	if (!press || !isMotionOn() || typeof dialog.animate !== "function" || !usable(press.rect) || dialog.contains(press.from)) return null;
	const { el, full } = partOf(dialog);
	const place = el.getBoundingClientRect();
	const [small, big] = frames(press.rect, place, full);
	el.animate([full ? small : { ...small, opacity: 0.3 }, full ? big : { ...big, opacity: 1 }], { duration: GROW_MS, easing: GROW_EASE });
	if (full) edge(press.rect, place, GROW_MS, GROW_EASE);
	return press;
}

/**
 * Sends a copy of a pop-up that is about to be taken away back into the row it came from, which lights up as it lands.
 * Call it while the pop-up is still in the page.
 */
export function shrinkBack(dialog: HTMLElement, backdrop: HTMLElement | null, grown: Grown): void {
	const rect = grown.from.isConnected ? grown.from.getBoundingClientRect() : grown.rect;
	if (!isMotionOn() || !dialog.isConnected || !usable(rect)) return;
	const { el, full } = partOf(dialog);
	const place = el.getBoundingClientRect();
	const scrolled = Array.from(dialog.querySelectorAll("*")).map((n) => n.scrollTop);
	const copies = [backdrop, dialog].flatMap((node) => (node ? [node.cloneNode(true) as HTMLElement] : []));
	const copy = copies[copies.length - 1];
	const all = Array.from(copy.querySelectorAll<HTMLElement>("*"));
	for (const c of copies) {
		c.setAttribute("aria-hidden", "true");
		c.inert = true;
		c.style.pointerEvents = "none";
	}
	for (const n of [copy, ...all]) for (const a of ["id", "role", "aria-modal", "aria-label", "aria-labelledby", "data-testid"]) n.removeAttribute(a);
	document.body.append(...copies);
	scrolled.forEach((top, i) => {
		if (top > 0 && all[i]) all[i].scrollTop = top;
	});
	const [small, big] = frames(rect, place, full);
	const moving = full ? copy : (copy.firstElementChild instanceof HTMLElement && el !== dialog ? copy.firstElementChild : copy);
	const clear = (): void => copies.forEach((c) => c.remove());
	if (copies.length > 1) copies[0].animate([{ opacity: getComputedStyle(copies[0]).opacity }, { opacity: 0 }], { duration: SHRINK_MS, fill: "forwards" });
	const run = moving.animate([{ ...big, opacity: 1 }, { opacity: 1, offset: 0.7 }, { ...small, opacity: 0 }], { duration: SHRINK_MS, easing: SHRINK_EASE, fill: "forwards" });
	run.onfinish = () => {
		clear();
		if (grown.from.isConnected) grown.from.animate([{ boxShadow: "inset 0 0 0 200px rgba(249,237,50,.45)" }, { boxShadow: "inset 0 0 0 200px rgba(249,237,50,0)" }], { duration: 420, easing: "ease-out" });
	};
	run.oncancel = clear;
	// Taken away for good, or only for a moment (React does this on purpose in development)?
	queueMicrotask(() => {
		if (dialog.isConnected) run.cancel();
	});
}
