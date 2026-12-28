/** Totals worth chasing. Cards, goals conceded, averages and rates are left out on purpose. */
const CHASED = /^(apps|appearances|starts|mins|minutes|mom|goals|goals scored|assists|clean sheets|wins|games|games played|players|fantasy points|saves)$/i;

/** The next round number after `value`, and how much of the way from the last one has been covered. */
export function nextTarget(value: number): { target: number; toGo: number; covered: number } {
	const gap = value < 100 ? 10 : value < 1000 ? 50 : value < 10000 ? 500 : 1000;
	const target = (Math.floor(value / gap) + 1) * gap;
	return { target, toGo: target - value, covered: (value - (target - gap)) / gap };
}

/** The target for a tile such as "Apps 158", or null if it is not a total that anyone is chasing. */
export function targetOf(tile: Element): (ReturnType<typeof nextTarget> & { number: HTMLElement }) | null {
	const number = tile.querySelector<HTMLElement>(".mo-num");
	const text = number?.textContent?.trim() ?? "";
	const label = (tile.textContent ?? "").replace(text, "").trim();
	if (!number || !/^\d[\d,]*$/.test(text) || !CHASED.test(label)) return null;
	const value = Number(text.replace(/,/g, ""));
	return value < 5 ? null : { ...nextTarget(value), number };
}

const SVG = "http://www.w3.org/2000/svg";

/** A yellow line runs round the tile, as far as the total has got, and a tag says what is left. Gone after four seconds. */
export function showTarget(tile: HTMLElement): (() => void) | null {
	const goal = targetOf(tile);
	if (!goal || typeof tile.animate !== "function") return null;
	const was = tile.style.position;
	if (getComputedStyle(tile).position === "static") tile.style.position = "relative";
	const over = document.createElement("span");
	over.className = "mo-target";
	over.setAttribute("aria-hidden", "true");
	const svg = document.createElementNS(SVG, "svg");
	const line = document.createElementNS(SVG, "rect");
	for (const [k, v] of Object.entries({ x: "1.5", y: "1.5", rx: "8", pathLength: "100", fill: "none", stroke: "#f9ed32", "stroke-width": "3" })) line.setAttribute(k, v);
	svg.append(line);
	const tag = document.createElement("b");
	tag.textContent = `${goal.toGo.toLocaleString()} to ${goal.target.toLocaleString()}`;
	over.append(svg, tag);
	tile.append(over);
	const far = Math.max(4, Math.round(goal.covered * 100));
	const runs = [
		line.animate([{ strokeDasharray: "0 100" }, { strokeDasharray: `${far} 100` }], { duration: 850, easing: "ease-in-out", fill: "both" }),
		tag.animate([{ scale: 0 }, { scale: 1 }], { duration: 350, delay: 700, easing: "cubic-bezier(.3,1.5,.5,1)", fill: "both" }),
		goal.number.animate([{ translate: "0 0" }, { translate: "0 -5px" }, { translate: "0 0" }, { translate: "0 -3px" }, { translate: "0 0" }], { duration: 600, delay: 800 }),
	];
	const leave = over.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 3700, fill: "forwards" });
	const clear = (): void => {
		runs.forEach((r) => r.cancel());
		over.remove();
		tile.style.position = was;
	};
	leave.onfinish = clear;
	return clear;
}
