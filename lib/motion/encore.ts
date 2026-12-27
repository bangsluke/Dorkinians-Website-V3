/**
 * Now and then, one stat that has already arrived does something small again, so a page left open still has life in it.
 * One at a time, only when it can be seen, and never while someone is scrolling, typing or has a pop-up open.
 */
type Move = (el: HTMLElement) => void;

const run = (el: Element | null, frames: Keyframe[], duration: number, delay = 0): void => {
	el?.animate?.(frames, { duration, delay, easing: "ease-in-out" });
};
const glint: Move = (el) => run(el, [{ scale: 1 }, { scale: 1.12, color: "#f9ed32", offset: 0.35 }, { scale: 1 }], 900);
const hop: Move = (el) => run(el, [{ translate: "0 0" }, { translate: "0 -8px", offset: 0.3 }, { translate: "0 2px", offset: 0.65 }, { translate: "0 0" }], 620);
const wobble: Move = (el) => run(el, [{ rotate: "0deg" }, { rotate: "-7deg" }, { rotate: "6deg" }, { rotate: "-3deg" }, { rotate: "0deg" }], 800);
const glow: Move = (el) => run(el, [{ filter: "drop-shadow(0 0 0 rgba(249,237,50,0))" }, { filter: "drop-shadow(0 0 9px rgba(249,237,50,.95))" }, { filter: "drop-shadow(0 0 0 rgba(249,237,50,0))" }], 1400);
const pulse: Move = (el) => run(el, [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], 1300);
const tile: Move = (el) => {
	const icon = el.querySelector<HTMLElement>("img, svg");
	const number = el.querySelector<HTMLElement>(".mo-num");
	if (icon) hop(icon);
	if (number) glint(number);
};

/** What can move again, and how. Order does not matter: one is picked at random from those on screen. */
const ENCORES: [selector: string, move: Move][] = [
	['.mo-kpis[data-mo="done"] > *', tile],
	['[data-mo="done"]:not(.mo-kpis) .mo-num', glint],
	['[data-mo="done"] .mo-best-bar', glow],
	['[data-mo="done"] .sc-heat-blob', pulse],
	['[data-mo="done"] .sc-stamp', wobble],
	['[data-mo="done"] .sc-podium-crown', wobble],
	['[data-mo="done"] .sc-steps-face', hop],
	['[data-mo="done"] .sc-impact-delta', glint],
	['[data-mo="done"] .sc-ring-wrap', glow],
	['.mo-cabinet[data-mo="done"] .mo-trophy', wobble],
];
const FIRST = 5000;
const QUIET = 1500;

/** Milliseconds until the next one: between 6 and 11 seconds, so it never settles into a beat. */
export function nextEncore(random: () => number = Math.random): number {
	return 6000 + random() * 5000;
}

/** Any item but the one that went last, unless that is the only one there is. */
export function pickEncore<T>(items: readonly T[], last: T | null, random: () => number = Math.random): T | null {
	const rest = items.length > 1 ? items.filter((i) => i !== last) : items;
	return rest[Math.floor(random() * rest.length)] ?? null;
}

function canBeSeen(el: Element): boolean {
	const r = el.getBoundingClientRect();
	if (r.width === 0 || r.height === 0) return false;
	const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
	return at != null && (el.contains(at) || at.contains(el));
}

export function startEncores(): () => void {
	let last: Element | null = null;
	let busyAt = 0;
	const busy = (): void => {
		busyAt = performance.now();
	};
	const go = (): void => {
		timer = setTimeout(go, nextEncore());
		if (document.hidden || performance.now() - busyAt < QUIET || document.querySelector('[aria-modal="true"], [role="listbox"]')) return;
		// Each kind gets the same chance, however many of it there are.
		const kinds = ENCORES.map(([selector, move]) => ({ move, els: Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(canBeSeen) })).filter((k) => k.els.length > 0);
		const kind = pickEncore(kinds, null);
		const el = kind && pickEncore<HTMLElement>(kind.els, last as HTMLElement | null);
		if (!el) return;
		last = el;
		kind.move(el);
	};
	let timer = setTimeout(go, FIRST);
	const events = ["scroll", "pointerdown", "keydown"] as const;
	events.forEach((e) => document.addEventListener(e, busy, { passive: true, capture: true }));
	return () => {
		clearTimeout(timer);
		events.forEach((e) => document.removeEventListener(e, busy, true));
	};
}
