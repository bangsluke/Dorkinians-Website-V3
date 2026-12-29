/** Which section is being read: the last one whose top has gone past `line`, or the first when none has. `tops` are in page order. */
export function readingAt(tops: number[], line: number): number {
	let at = 0;
	tops.forEach((top, i) => {
		if (top <= line) at = i;
	});
	return at;
}

const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Scrolls `scroller` until `el` is `gap` below its top. Sections load as they come near, which moves the ones after
 * them, so where to stop is worked out again on every frame and once more after landing. Touching the page takes over.
 */
export function glideTo(scroller: HTMLElement, el: HTMLElement, gap: number, moving: boolean, landed: () => void = () => {}): () => void {
	const target = (): number => Math.max(0, scroller.scrollTop + el.getBoundingClientRect().top - scroller.getBoundingClientRect().top - gap);
	const from = scroller.scrollTop;
	const began = performance.now();
	const length = moving ? 650 : 0;
	let frame = 0;
	const timers: ReturnType<typeof setTimeout>[] = [];
	const stop = (): void => {
		cancelAnimationFrame(frame);
		timers.forEach(clearTimeout);
		for (const name of ["wheel", "touchmove", "keydown"]) scroller.removeEventListener(name, stop);
		landed();
		landed = () => {};
	};
	const settle = (): void => {
		scroller.scrollTop = target();
	};
	const tick = (now: number): void => {
		const t = length === 0 ? 1 : Math.min(1, (now - began) / length);
		scroller.scrollTop = from + (target() - from) * ease(t);
		if (t < 1) frame = requestAnimationFrame(tick);
		else timers.push(setTimeout(settle, 250), setTimeout(settle, 700), setTimeout(stop, 750));
	};
	for (const name of ["wheel", "touchmove", "keydown"]) scroller.addEventListener(name, stop, { passive: true });
	if (moving) frame = requestAnimationFrame(tick);
	else tick(began);
	return stop;
}
