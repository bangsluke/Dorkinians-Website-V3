/** Section cards that tip up as they are scrolled into view. */
const CARDS = '.bg-white\\/10.rounded-lg, .rounded-xl.border.bg-black\\/15, [data-depth]';
/** Pop-ups, Wrapped and anything about to be made into a picture are left alone. */
const LEAVE = '[role="dialog"], [aria-modal="true"], [data-no-depth], .react-loading-skeleton, .chalk';

/**
 * How far back a card leans: 0 is upright, 1 is right back. `top` is from the top of the scrolling area, which is
 * `height` tall, and `left` is how much there is still to scroll, so the last cards always end up standing.
 */
export function leanOf(top: number, height: number, left: number): number {
	const lean = Math.min(1, Math.max(0, (top - height * 0.66) / (height * 0.4)));
	return Math.min(lean, Math.max(0, left / 160));
}

const DROP = 60;

/** A long box full of other cards: its cards lean, it does not. */
function isWrapper(el: Element, height: number, area: number): boolean {
	return height > area * 1.3 && el.querySelector(CARDS) != null;
}

function insideCard(el: HTMLElement, area: number): boolean {
	let up = el.parentElement?.closest<HTMLElement>(CARDS);
	while (up) {
		if (!isWrapper(up, up.offsetHeight, area)) return true;
		up = up.parentElement?.closest<HTMLElement>(CARDS);
	}
	return false;
}

/** Leans the cards near the bottom of whatever is scrolling back, and stands them up as they come in. */
export function startDepth(): () => void {
	/** Cards leaning right now, and by how much. */
	const leaning = new Map<HTMLElement, number>();
	const held = new WeakSet<HTMLElement>();
	let frame = 0;

	const stand = (el: HTMLElement): void => {
		el.style.transform = "";
		el.style.transformOrigin = "";
		el.style.opacity = "";
		leaning.delete(el);
	};
	const scrollerOf = (el: HTMLElement): HTMLElement => {
		let up = el.parentElement;
		while (up && !(up.scrollHeight > up.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(up).overflowY))) up = up.parentElement;
		return up ?? (document.scrollingElement as HTMLElement) ?? document.documentElement;
	};

	const update = (): void => {
		frame = 0;
		const scrollers = new Map<Element | null, { top: number; height: number; left: number }>();
		const next: { el: HTMLElement; p: number; height: number }[] = [];
		for (const el of document.querySelectorAll<HTMLElement>(CARDS)) {
			if (el.closest(LEAVE)) continue;
			// Something else is already moving it.
			if (!leaning.has(el) && el.style.transform) continue;
			let area = scrollers.get(el.parentElement);
			if (!area) {
				const s = scrollerOf(el);
				const page = s === document.scrollingElement || s === document.documentElement;
				const height = page ? window.innerHeight : s.clientHeight;
				area = { top: page ? 0 : s.getBoundingClientRect().top, height, left: s.scrollHeight - height - s.scrollTop };
				scrollers.set(el.parentElement, area);
			}
			const height = el.offsetHeight;
			if (height < 40 || isWrapper(el, height, area.height) || insideCard(el, area.height)) {
				if (leaning.has(el)) stand(el);
				continue;
			}
			// The top edge only ever moves down by DROP as a card leans, so take that off to find its place.
			const top = el.getBoundingClientRect().top - (leaning.get(el) ?? 0) * DROP - area.top;
			if (top > area.height + 400) continue;
			next.push({ el, height, p: held.has(el) || el.matches(":focus-within") ? 0 : leanOf(top, area.height, area.left) });
		}
		for (const { el, p, height } of next) {
			if (p <= 0.001) {
				if (leaning.has(el)) stand(el);
				continue;
			}
			leaning.set(el, p);
			// A tall card tips by less, so its far edge never runs off into the distance.
			const tip = 36 * Math.min(1, 320 / height);
			el.style.transformOrigin = "50% 0";
			el.style.transform = `perspective(900px) translateY(${(p * DROP).toFixed(1)}px) rotateX(${(-p * tip).toFixed(1)}deg) scale(${(1 - p * 0.08).toFixed(3)})`;
			el.style.opacity = (1 - p * 0.5).toFixed(2);
		}
		for (const el of leaning.keys()) if (!el.isConnected) leaning.delete(el);
	};
	const ask = (): void => {
		if (!frame) frame = requestAnimationFrame(update);
	};
	// Touching a card stands it up at once, so menus and pop-ups inside it open where they should.
	const touch = (e: Event): void => {
		const card = e.target instanceof Element ? e.target.closest<HTMLElement>(CARDS) : null;
		if (!card || !leaning.has(card)) return;
		held.add(card);
		stand(card);
	};

	const changes = new MutationObserver(ask);
	changes.observe(document.body, { childList: true, subtree: true });
	document.addEventListener("scroll", ask, { passive: true, capture: true });
	document.addEventListener("click", touch, true);
	document.addEventListener("focusin", ask);
	window.addEventListener("resize", ask);
	ask();
	return () => {
		cancelAnimationFrame(frame);
		changes.disconnect();
		document.removeEventListener("scroll", ask, true);
		document.removeEventListener("click", touch, true);
		document.removeEventListener("focusin", ask);
		window.removeEventListener("resize", ask);
		for (const el of [...leaning.keys()]) stand(el);
	};
}
