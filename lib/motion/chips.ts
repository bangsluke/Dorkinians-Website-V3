import { isMotionOn } from "@/lib/motion/preference";

const visible = (r: DOMRect): boolean => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;

/**
 * Filters just applied: a copy of each label under the name leaves its own option in the panel (or the panel's
 * button, if that part of the panel is folded away) and lands on the real one.
 */
export function flyChips(panel: HTMLElement | null): void {
	if (!panel || !isMotionOn() || typeof panel.animate !== "function") return;
	const options = Array.from(panel.querySelectorAll<HTMLElement>("label, button, [role='option']"));
	const fallback = document.activeElement instanceof HTMLElement && panel.contains(document.activeElement) ? document.activeElement : panel;
	const chips = Array.from(document.querySelectorAll<HTMLElement>("[data-filter-chip]")).filter((c) => {
		const r = c.getBoundingClientRect();
		return visible(r) && r.left < window.innerWidth - 20;
	});
	chips.forEach((chip, i) => {
		const to = chip.getBoundingClientRect();
		const option = options.find((o) => o.textContent?.trim() === chip.dataset.filterChip && visible(o.getBoundingClientRect()));
		const from = (option ?? fallback).getBoundingClientRect();
		const copy = chip.cloneNode(true) as HTMLElement;
		copy.setAttribute("aria-hidden", "true");
		copy.removeAttribute("data-filter-chip");
		Object.assign(copy.style, { position: "fixed", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, margin: "0", zIndex: "10030", pointerEvents: "none" });
		document.body.appendChild(copy);
		const x = from.left + Math.min(from.width / 2, 90) - (to.left + to.width / 2);
		const y = from.top + from.height / 2 - (to.top + to.height / 2);
		const delay = i * 90;
		const hide = chip.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 600 + delay });
		const fly = copy.animate(
			[
				{ transform: `translate(${x}px, ${y}px) scale(1.12)` },
				{ transform: "translate(0, 0) scale(1.06)", offset: 0.82 },
				{ transform: "translate(0, 0) scale(1)" },
			],
			{ duration: 600, delay, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
		);
		const land = (): void => {
			hide.cancel();
			copy.remove();
		};
		fly.onfinish = land;
		fly.oncancel = land;
	});
}
