import { fireSparks } from "@/lib/motion/particles";
import { isMotionOn } from "@/lib/motion/preference";

/**
 * Carries something from one screen to the next: a copy is lifted off the old screen, waits above the page,
 * and lands on the new element when it mounts. If the new screen never asks for it, the copy fades away.
 */
type FlightId = "photo" | "name";
type Flight = { node: HTMLElement; from: DOMRect; timer: ReturnType<typeof setTimeout> };
const flights = new Map<FlightId, Flight>();
const GIVE_UP_MS = 6000;
const FLY_MS = 560;

/** Where the screen was last pressed, so a chosen name can leave from under the finger. */
let lastPress = { x: 0, y: 0 };
let pressed: { from: HTMLElement; rect: DOMRect; at: number } | null = null;
const FRESH_MS = 1500;
export function rememberPress(x: number, y: number, target?: EventTarget | null): void {
	lastPress = { x, y };
	const from = target instanceof Element ? target.closest<HTMLElement>("button, a, tr, li, [role='button'], [data-press]") : null;
	pressed = from ? { from, rect: from.getBoundingClientRect(), at: performance.now() } : null;
}

/** The row or button pressed a moment ago, and where it was. */
export function lastPressed(): { from: HTMLElement; rect: DOMRect } | null {
	return pressed && performance.now() - pressed.at < FRESH_MS ? { from: pressed.from, rect: pressed.rect } : null;
}

function drop(id: FlightId): void {
	const f = flights.get(id);
	if (!f) return;
	clearTimeout(f.timer);
	flights.delete(id);
	f.node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).onfinish = () => f.node.remove();
}

function lift(id: FlightId, node: HTMLElement, rect: DOMRect): void {
	drop(id);
	node.setAttribute("aria-hidden", "true");
	node.dataset.motionFlight = id;
	Object.assign(node.style, {
		position: "fixed",
		left: `${rect.left}px`,
		top: `${rect.top}px`,
		width: `${rect.width}px`,
		height: `${rect.height}px`,
		margin: "0",
		pointerEvents: "none",
		zIndex: "10040",
	});
	document.body.appendChild(node);
	flights.set(id, { node, from: rect, timer: setTimeout(() => drop(id), GIVE_UP_MS) });
}

function canFly(): boolean {
	return isMotionOn() && typeof document.body.animate === "function";
}

/** Lift the player's photo: from where it is on screen, or as a small copy from the name that was tapped. */
export function launchPhoto(playerName: string, thumb?: string | null): void {
	if (!canFly()) return;
	const onScreen = Array.from(document.querySelectorAll<HTMLElement>("[data-testid='player-photo']")).find((b) => b.dataset.player === playerName);
	const source = onScreen?.querySelector("img");
	const rect = onScreen?.getBoundingClientRect();
	const visible = rect && rect.width > 8 && rect.bottom > 0 && rect.top < window.innerHeight;
	const src = visible ? source?.currentSrc || source?.src : thumb;
	if (!src) return;
	const img = document.createElement("img");
	img.src = src;
	img.alt = "";
	Object.assign(img.style, { objectFit: "cover", borderRadius: "12px", boxShadow: "0 16px 40px rgba(0,0,0,.45)" });
	lift("photo", img, visible ? rect : new DOMRect(lastPress.x - 22, lastPress.y - 22, 44, 44));
	if (!visible) img.animate([{ scale: 0 }, { scale: 1.15 }, { scale: 1 }], { duration: 260, easing: "ease-out" });
}

export function launchName(name: string): void {
	if (!canFly()) return;
	const el = document.createElement("div");
	el.textContent = name;
	Object.assign(el.style, { color: "#f9ed32", font: "600 14px/20px Inter, system-ui, sans-serif", whiteSpace: "nowrap", textAlign: "center" });
	const width = Math.min(window.innerWidth - 24, name.length * 9 + 12);
	const left = Math.max(12, Math.min(window.innerWidth - width - 12, lastPress.x - width / 2));
	lift("name", el, new DOMRect(left, lastPress.y - 10, width, 20));
}

function easeOutBack(t: number): number {
	const c = 1.15;
	return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

/** Bring the waiting copy down onto `target`, following it if the page is still settling. */
export function landFlight(id: FlightId, target: HTMLElement | null, onLand?: () => void): boolean {
	const f = flights.get(id);
	if (!f || !target) return false;
	clearTimeout(f.timer);
	flights.delete(id);
	const started = performance.now();
	const fromX = f.from.left + f.from.width / 2;
	const fromY = f.from.top + f.from.height / 2;
	target.style.visibility = "hidden";

	const step = (now: number): void => {
		const t = Math.min(1, (now - started) / FLY_MS);
		const gone = !target.isConnected;
		if (gone || t >= 1) {
			target.style.visibility = "";
			f.node.remove();
			if (gone) return;
			if (id === "photo") fireSparks(target, { count: 40, speed: 460 });
			onLand?.();
			return;
		}
		const to = target.getBoundingClientRect();
		const k = easeOutBack(t);
		const scale = id === "name" ? Math.max(1, Math.min(2.2, to.height / f.from.height)) : to.width / f.from.width;
		const x = (to.left + to.width / 2 - fromX) * k;
		const y = (to.top + to.height / 2 - fromY) * k;
		f.node.style.transform = `translate(${x}px, ${y}px) scale(${1 + (scale - 1) * k})`;
		requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
	return true;
}
