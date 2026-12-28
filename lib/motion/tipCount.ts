import { isMotionOn } from "@/lib/motion/preference";

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const COUNT_MS = 460;

/** `text` with every number in it part of the way there, keeping its commas and decimal places. "4-4-2" and "2024/25" are left alone. */
export function partWay(text: string, k: number): string {
	if (k >= 1 || /\d[-/]\d/.test(text)) return text;
	return text.replace(NUMBER, (found) => {
		const places = found.split(".")[1]?.length ?? 0;
		const value = Number(found.replace(/,/g, "")) * k;
		return found.includes(",") ? value.toLocaleString("en-GB", { minimumFractionDigits: places, maximumFractionDigits: places }) : value.toFixed(places);
	});
}

/** The pieces of text after a colon on each line, or every line when none has one. Titles and dates are left alone. */
function values(root: Element): Text[] {
	const lines = Array.from(root.querySelectorAll("p, div")).filter((l) => !l.querySelector("p, div"));
	const labelled = lines.filter((l) => l.textContent?.includes(":"));
	return (labelled.length > 0 ? labelled : lines.length > 1 ? lines.slice(1) : lines).flatMap((line) => {
		const texts: Text[] = [];
		const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
		let past = labelled.length === 0;
		while (walk.nextNode()) {
			const t = walk.currentNode as Text;
			if (past && /\d/.test(t.data)) texts.push(t);
			if (t.data.includes(":")) past = true;
		}
		return texts;
	});
}

/**
 * The box over a chart pops up with its numbers counting. The counting is done on a copy laid over the real text,
 * which React may change at any moment. Returns a way to drop the copy.
 */
export function popTip(box: HTMLElement): () => void {
	if (!isMotionOn() || typeof box.animate !== "function") return () => {};
	box.animate([{ scale: 0.3, opacity: 0 }, { scale: 1.06, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { duration: 260, easing: "ease-out" });
	const copy = box.cloneNode(true) as HTMLElement;
	const texts = values(copy);
	if (texts.length === 0) return () => {};
	copy.setAttribute("aria-hidden", "true");
	copy.removeAttribute("role");
	copy.dataset.tipCopy = "true";
	Object.assign(copy.style, { position: "absolute", inset: "-1px", margin: "0" });
	const finals = texts.map((t) => t.data);
	const start = performance.now();
	let frame = 0;
	const draw = (now: number): void => {
		const t = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
		if (t >= 1) return drop();
		const k = 1 - Math.pow(1 - t, 3);
		texts.forEach((node, i) => {
			node.data = partWay(finals[i], k);
		});
		frame = requestAnimationFrame(draw);
	};
	const drop = (): void => {
		cancelAnimationFrame(frame);
		copy.remove();
	};
	box.append(copy);
	draw(start);
	return drop;
}
