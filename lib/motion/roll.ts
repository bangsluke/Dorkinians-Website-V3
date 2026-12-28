/** Scoreboard digits: rolls the digits of `el` from one value to the next, over the top of the real text. */
const DIGIT = /\d/;

export type RollPlan = { char: string; from: number; steps: number }[];

/** One entry per character of `to`; digits get a start digit and how many places to roll. */
export function planRoll(from: string | null, to: string): RollPlan {
	const digitsBefore = from ? from.replace(/\D/g, "") : "";
	const total = to.replace(/\D/g, "").length;
	let seen = 0;
	return [...to].map((char) => {
		if (!DIGIT.test(char)) return { char, from: 0, steps: 0 };
		const placeFromRight = total - seen - 1;
		seen += 1;
		const end = Number(char);
		if (from == null) return { char, from: 0, steps: end + 10 };
		const start = Number(digitsBefore[digitsBefore.length - 1 - placeFromRight] ?? 0);
		return { char, from: start, steps: (end - start + 10) % 10 };
	});
}

/** The digits on one Wrapped reel: a full turn from 0, stopping on `digit`, which must be the last entry. */
export function reelFor(digit: number): number[] {
	return Array.from({ length: digit + 11 }, (_, k) => k % 10);
}

export function rollDigits(el: HTMLElement, from: string | null, to: string, { duration = 900, delay = 0 }: { duration?: number; delay?: number } = {}): () => void {
	const text = el.firstElementChild as HTMLElement | null;
	if (!text || typeof el.animate !== "function" || !DIGIT.test(to)) return () => {};
	const h = text.offsetHeight;
	const fontSize = Number.parseFloat(getComputedStyle(text).fontSize) || 16;
	// Wrapped onto two lines, or not laid out: leave the plain text alone.
	if (h === 0 || h > fontSize * 2.4) return () => {};

	el.querySelector("[data-roll]")?.remove();
	const overlay = document.createElement("span");
	overlay.dataset.roll = "true";
	overlay.setAttribute("aria-hidden", "true");
	Object.assign(overlay.style, { position: "absolute", left: "0", top: "0", height: `${h}px`, lineHeight: `${h}px`, whiteSpace: "pre", overflow: "hidden", paddingRight: "0.15em", pointerEvents: "none" });

	const running: Animation[] = [];
	planRoll(from, to).forEach((d, i) => {
		if (d.steps === 0) {
			overlay.append(d.char);
			return;
		}
		const win = document.createElement("span");
		// The spare width keeps the lean of an italic digit from being cut off.
		Object.assign(win.style, { display: "inline-block", height: `${h}px`, overflow: "hidden", verticalAlign: "top", paddingRight: "0.15em", marginRight: "-0.15em" });
		const col = document.createElement("span");
		col.style.display = "block";
		for (let k = 0; k <= d.steps; k++) {
			const cell = document.createElement("span");
			cell.textContent = String((d.from + k) % 10);
			Object.assign(cell.style, { display: "block", height: `${h}px` });
			col.append(cell);
		}
		win.append(col);
		overlay.append(win);
		running.push(
			col.animate([{ transform: "translateY(0)" }, { transform: `translateY(${-d.steps * h}px)` }], {
				duration: duration * (0.72 + Math.min(i, 5) * 0.09),
				delay,
				easing: "cubic-bezier(.2,.85,.25,1)",
				fill: "both",
			}),
		);
	});
	if (running.length === 0) return () => {};
	text.style.opacity = "0";
	el.append(overlay);

	let done = false;
	const finish = (): void => {
		if (done) return;
		done = true;
		overlay.remove();
		text.style.opacity = "";
	};
	void Promise.allSettled(running.map((a) => a.finished)).then(finish);
	return () => {
		running.forEach((a) => a.cancel());
		finish();
	};
}
