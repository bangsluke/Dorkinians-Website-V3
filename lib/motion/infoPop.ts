import { isMotionOn } from "@/lib/motion/preference";

/** A message stretches out of the little i (or whatever was tapped), and `shrinkInfo` sends a copy of it back. */
function from(el: HTMLElement, trigger: DOMRect): Keyframe {
	const at = el.getBoundingClientRect();
	const x = trigger.left + trigger.width / 2 - at.left - at.width / 2;
	const y = trigger.top + trigger.height / 2 - at.top - at.height / 2;
	return { transform: `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(.08, .16)`, borderRadius: "60px", opacity: 0.6 };
}

export function growInfo(el: HTMLElement, trigger: DOMRect): void {
	if (!isMotionOn()) return;
	el.animate?.([from(el, trigger), { transform: "scale(1.04, .96)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
}

export function shrinkInfo(el: HTMLElement, trigger: DOMRect): void {
	if (!isMotionOn() || typeof el.animate !== "function") return;
	const copy = el.cloneNode(true) as HTMLElement;
	copy.setAttribute("aria-hidden", "true");
	copy.removeAttribute("role");
	copy.style.pointerEvents = "none";
	document.body.append(copy);
	const run = copy.animate([{ transform: "none", opacity: 1 }, from(copy, trigger)], { duration: 200, easing: "ease-in", fill: "forwards" });
	run.onfinish = () => copy.remove();
	run.oncancel = () => copy.remove();
}
