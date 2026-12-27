import { isMotionOn } from "@/lib/motion/preference";

let flying = false;

/** A tapped question is pressed in, flies up into the question box while the others fade, then `ask` runs. */
export function askFly(card: HTMLElement, question: string, ask: () => void): void {
	const box = document.getElementById("chatbot-input");
	if (flying) return;
	if (!isMotionOn() || !box || typeof card.animate !== "function") return ask();
	flying = true;
	const from = card.getBoundingClientRect();
	const to = box.getBoundingClientRect();
	const copy = document.createElement("div");
	copy.textContent = question;
	copy.className = "mo-ask";
	copy.setAttribute("aria-hidden", "true");
	Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
	document.body.appendChild(copy);
	const runs = Array.from(card.parentElement?.children ?? []).map((el) => el.animate(el === card ? [{ opacity: 0 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0.2 }], { duration: 300, fill: "forwards" }));
	const x = to.left + to.width / 2 - (from.left + from.width / 2);
	// When the box has scrolled off the top, head for the top edge.
	const y = Math.max(24, to.top + to.height / 2) - (from.top + from.height / 2);
	const size = to.width / from.width;
	const fly = copy.animate(
		[
			{ transform: "scale(1)", easing: "ease-in-out" },
			{ transform: "scale(.95)", offset: 0.2, easing: "cubic-bezier(.4,0,.2,1)" },
			{ transform: `translate(${x}px, ${y}px) scale(${size}, ${Math.min(1, to.height / from.height)})` },
		],
		{ duration: 700, fill: "forwards" },
	);
	const land = (): void => {
		if (!flying) return;
		flying = false;
		copy.remove();
		ask();
		box.animate([{ boxShadow: "0 0 0 6px rgba(249,237,50,.55)" }, { boxShadow: "0 0 0 0 rgba(249,237,50,0)" }], { duration: 450 });
		runs.forEach((r) => r.cancel());
	};
	fly.onfinish = land;
	fly.oncancel = land;
}
