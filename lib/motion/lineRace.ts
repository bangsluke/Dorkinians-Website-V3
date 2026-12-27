import { isMotionOn } from "@/lib/motion/preference";

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Draws every line of a recharts chart from left to right with something at its head: a ball for one line,
 * a dot in the team's colour when several race. The chart can still be loading when this is called.
 */
export function raceLines(container: HTMLElement, { duration = 1700, head = "dot", only }: { duration?: number; head?: "ball" | "dot"; only?: string } = {}): () => void {
	if (!isMotionOn()) return () => {};
	let raf = 0;
	let undo = (): void => {};
	const startedLooking = performance.now();

	const run = (paths: SVGPathElement[]): void => {
		const svg = paths[0].ownerSVGElement;
		if (!svg) return;
		const runners = paths.map((path, i) => {
			const length = path.getTotalLength();
			const dash = path.style.strokeDasharray;
			const leads = !only || path.getAttribute("stroke") === only;
			let g: SVGGElement | null = null;
			if (leads) {
				g = document.createElementNS(SVG_NS, "g");
				g.setAttribute("aria-hidden", "true");
				g.innerHTML =
					head === "ball"
						? '<circle r="8.5" fill="#fff" stroke="#111" stroke-width="1"/><path d="M0-3.6 3.4-1.1 2.1 2.9H-2.1L-3.4-1.1ZM0-8.4V-3.6M8-2.6 3.4-1.1M5 6.8 2.1 2.9M-5 6.8-2.1 2.9M-8-2.6-3.4-1.1" fill="#111" stroke="#111"/>'
						: `<circle r="7" fill="${path.getAttribute("stroke") ?? "#f9ed32"}" stroke="#fff" stroke-width="2"/>`;
				svg.appendChild(g);
			}
			return { path, length, dash, g, late: head === "dot" ? i * 70 : 0 };
		});
		const dots = Array.from(container.querySelectorAll<SVGElement>(".recharts-line-dots, .recharts-label-list, .recharts-scatter"));
		dots.forEach((d) => (d.style.opacity = "0"));
		undo = () => {
			runners.forEach((r) => {
				r.path.style.strokeDasharray = r.dash;
				r.path.style.strokeDashoffset = "";
				r.g?.remove();
			});
			dots.forEach((d) => (d.style.opacity = ""));
			undo = () => {};
		};
		const started = performance.now();
		const step = (now: number): void => {
			let busy = false;
			for (const r of runners) {
				const t = Math.min(1, Math.max(0, (now - started - r.late) / duration));
				if (t < 1) busy = true;
				const k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
				r.path.style.strokeDasharray = `${r.length} ${r.length}`;
				r.path.style.strokeDashoffset = String(r.length * (1 - k));
				if (r.g) {
					const p = r.path.getPointAtLength(r.length * k);
					const bounce = head === "ball" ? Math.abs(Math.sin(k * 26)) * -5 : 0;
					r.g.setAttribute("transform", `translate(${p.x} ${p.y + bounce}) rotate(${head === "ball" ? k * 1500 : 0})`);
				}
			}
			const overall = Math.min(1, (now - started) / duration);
			dots.forEach((d) => (d.style.opacity = String(Math.max(0, (overall - 0.55) / 0.45))));
			if (busy && container.isConnected) raf = requestAnimationFrame(step);
			else undo();
		};
		raf = requestAnimationFrame(step);
	};

	const look = (): void => {
		const paths = Array.from(container.querySelectorAll<SVGPathElement>("path.recharts-line-curve")).filter((p) => p.getTotalLength() > 0);
		if (paths.length > 0) run(paths);
		else if (performance.now() - startedLooking < 1500) raf = requestAnimationFrame(look);
	};
	look();
	return () => {
		cancelAnimationFrame(raf);
		undo();
	};
}
