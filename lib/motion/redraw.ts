import { isMotionOn } from "@/lib/motion/preference";

/** The last navigation icon tapped, in case its bar is replaced while it is being drawn. */
let drawing: { testId: string; at: number } | null = null;
const DRAW_MS = 650;

function draw(button: Element | null | undefined): void {
	const icon = button?.querySelector("svg");
	if (!icon || typeof icon.animate !== "function") return;
	icon.querySelectorAll("path").forEach((path) => {
		const length = path.getTotalLength?.() ?? 0;
		if (length > 0) path.animate([{ strokeDasharray: `${length}`, strokeDashoffset: `${length}` }, { strokeDasharray: `${length}`, strokeDashoffset: "0" }], { duration: DRAW_MS, easing: "cubic-bezier(.45,0,.55,1)" });
	});
	icon.animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], { duration: 350, delay: DRAW_MS - 50, easing: "ease-in-out" });
}

/** The tapped icon draws itself again, then pops. */
export function redrawIcon(button: HTMLElement): void {
	if (!isMotionOn()) return;
	drawing = { testId: button.dataset.testid ?? "", at: performance.now() };
	draw(button);
}

/** Carries on in a bar that has just replaced the one that was tapped. */
export function finishRedraw(nav: HTMLElement | null): void {
	if (!nav || !drawing || performance.now() - drawing.at > 1500 || !isMotionOn()) return;
	draw(nav.querySelector(`[data-testid="${drawing.testId}"]`));
}
