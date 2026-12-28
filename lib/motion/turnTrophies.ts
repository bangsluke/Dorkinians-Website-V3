/** How far round a trophy has turned (degrees) and how much light it is in, by how far it is from the middle of the cabinet: 0 is the middle, 1 the edge. */
export function turnOf(far: number): { turn: number; light: number } {
	const out = Math.min(1, Math.max(0, (Math.abs(far) - 0.56) / 0.6));
	return { turn: Math.round(Math.sign(far) * out * 78), light: Number((1 - out * 0.7).toFixed(2)) };
}

/** Turns each trophy into the light as the cabinet is swiped, and away again as it leaves. */
export function turnTrophies(cabinet: HTMLElement): () => void {
	let frame = 0;
	const trophies = (): HTMLElement[] => Array.from(cabinet.querySelectorAll<HTMLElement>(".mo-trophy img"));
	const update = (): void => {
		frame = 0;
		const view = cabinet.getBoundingClientRect();
		const half = view.width / 2;
		if (half <= 0) return;
		const spots = trophies().map((el) => ({ el, at: (el.parentElement ?? el).getBoundingClientRect() }));
		for (const { el, at } of spots) {
			const { turn, light } = turnOf((at.left + at.width / 2 - view.left - half) / half);
			el.style.transform = turn === 0 ? "" : `perspective(420px) rotateY(${turn}deg)`;
			el.style.filter = light === 1 ? "" : `brightness(${light})`;
		}
	};
	const soon = (): void => {
		if (!frame) frame = requestAnimationFrame(update);
	};
	update();
	cabinet.addEventListener("scroll", soon, { passive: true });
	window.addEventListener("resize", soon);
	return () => {
		cancelAnimationFrame(frame);
		cabinet.removeEventListener("scroll", soon);
		window.removeEventListener("resize", soon);
		trophies().forEach((el) => {
			el.style.transform = "";
			el.style.filter = "";
		});
	};
}
