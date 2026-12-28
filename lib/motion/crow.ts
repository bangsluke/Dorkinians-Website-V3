import { CREST_FEATHERS } from "@/lib/motion/crestPaths";
import { fireSparks } from "@/lib/motion/particles";
import { isMotionOn } from "@/lib/motion/preference";

const OUT_MS = 500;
const CROW_MS = 850;
const BACK_MS = 420;

const svg = (name: string, attrs: Record<string, string>): SVGElement => {
	const el = document.createElementNS("http://www.w3.org/2000/svg", name);
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	return el;
};

let playing = false;

/**
 * The cockerel jumps out of the badge, crows, then goes back in as `then` runs, so the next page is there behind it.
 * A second tap or a key goes straight on. Without animation it is only `then`.
 */
export function crowThen(badge: Element | null | undefined, then: () => void): void {
	const from = badge?.getBoundingClientRect();
	if (playing) return;
	if (!badge || !from || from.width === 0 || !isMotionOn() || typeof document.body.animate !== "function") return then();
	playing = true;

	const stage = document.createElement("div");
	stage.className = "mo-crow";
	stage.setAttribute("aria-hidden", "true");
	stage.dataset.testid = "crest-crow";
	const size = Math.min(230, window.innerWidth * 0.56);
	const bird = document.createElement("div");
	bird.className = "mo-crow-bird";
	Object.assign(bird.style, { width: `${size}px`, height: `${size * 1.15}px` });
	const mark = svg("svg", { viewBox: "230 170 600 690", fill: "#f9ed32", width: "100%", height: "100%" });
	CREST_FEATHERS.forEach((d) => mark.append(svg("path", { d })));
	bird.append(mark);
	const rings = [0, 1, 2].map((i) => {
		const r = document.createElement("i");
		r.style.animationDelay = `${OUT_MS + 170 + i * 160}ms`;
		return r;
	});
	stage.append(...rings, bird);
	document.body.append(stage);

	const middle = { x: window.innerWidth / 2, y: window.innerHeight * 0.44 };
	const home = `translate(${from.left + from.width / 2 - middle.x}px, ${from.top + from.height / 2 - middle.y}px) scale(${from.width / size})`;
	const beak = { x: middle.x + size * 0.12, y: middle.y - size * 0.3 };
	stage.animate([{ backgroundColor: "rgba(4,12,7,0)" }, { backgroundColor: "rgba(4,12,7,.78)" }], { duration: 260, fill: "forwards" });
	bird.animate([{ transform: home }, { transform: "translate(0,0) scale(1)" }], { duration: OUT_MS, easing: "cubic-bezier(.3,1.4,.5,1)", fill: "backwards" });
	mark.animate([{ rotate: "0deg", scale: "1 1" }, { rotate: "-14deg", scale: "1 .92", offset: 0.18 }, { rotate: "9deg", scale: "1 1.12", offset: 0.4 }, { rotate: "9deg", scale: "1 1.12", offset: 0.75 }, { rotate: "0deg", scale: "1 1" }], { duration: CROW_MS, delay: OUT_MS, easing: "ease-in-out" });
	const sparks = setTimeout(() => fireSparks(beak, { count: 110, speed: 780 }), OUT_MS + 200);

	const events = ["pointerdown", "keydown"] as const;
	let gone = false;
	const leave = (): void => {
		if (gone) return;
		gone = true;
		clearTimeout(timer);
		clearTimeout(sparks);
		events.forEach((e) => window.removeEventListener(e, leave, true));
		rings.forEach((r) => r.remove());
		stage.style.pointerEvents = "none";
		then();
		stage.animate([{ backgroundColor: "rgba(4,12,7,.78)" }, { backgroundColor: "rgba(4,12,7,0)" }], { duration: BACK_MS, fill: "forwards" });
		const back = bird.animate([{ transform: "translate(0,0) scale(1)" }, { transform: home }], { duration: BACK_MS, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
		const end = (): void => {
			playing = false;
			stage.remove();
			fireSparks({ x: from.left + from.width / 2, y: from.top + from.height / 2 }, { count: 24, speed: 300 });
			badge.animate?.([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 340, easing: "ease-out" });
		};
		back.onfinish = end;
		back.oncancel = end;
	};
	const timer = setTimeout(leave, OUT_MS + CROW_MS);
	// Not the press that started it.
	setTimeout(() => {
		if (!gone) events.forEach((e) => window.addEventListener(e, leave, { capture: true, once: true }));
	}, 60);
}
