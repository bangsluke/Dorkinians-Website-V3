import { isMotionOn } from "@/lib/motion/preference";

const FLY_MS = 560;
const STEP_MS = 70;
const WAIT_MS = 900;

type Stat = { icon: string; name: string; value: string };
/** A stat box or a row of the table, and the pieces of text inside it. */
type Spot = Stat & { el: HTMLElement; img: HTMLImageElement; label: Text; number: Text };
type Place = { left: number; top: number; width: number; height: number };
type Words = Place & { text: string; look: CSSStyleDeclaration };
/** Where everything in a Spot is on the screen, so a copy can start or finish exactly on top of it. */
type Look = { box: Place; back: string; round: string; icon: Place & { src: string }; name: Words; value: Words };

const firstNumber = (text: string): string => text.match(/\d[\d,.]*/)?.[0].replace(/,/g, "") ?? "";

/** The row a tile belongs to: the same stat by name, or failing that the same icon beside the same number. */
export function rowFor(tile: Stat, rows: Stat[], taken: ReadonlySet<number>): number {
	const free = (i: number): boolean => !taken.has(i);
	const byName = rows.findIndex((r, i) => free(i) && r.name === tile.name);
	return byName >= 0 ? byName : rows.findIndex((r, i) => free(i) && r.icon === tile.icon && firstNumber(r.value) === firstNumber(tile.value));
}

function firstText(root: Element | null | undefined): Text | null {
	if (!root) return null;
	const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	while (walk.nextNode()) if ((walk.currentNode as Text).data.trim()) return walk.currentNode as Text;
	return null;
}

function read(el: HTMLElement, labelIn: Element, numberIn: Element | null): Spot[] {
	const img = el.querySelector("img");
	const label = firstText(labelIn);
	// RollingNumber keeps the real text in its first span; the reels beside it come and go.
	const number = firstText(numberIn?.querySelector(".mo-num > span") ?? numberIn);
	return img && label && number && label !== number ? [{ el, img, label, number, icon: img.currentSrc || img.src, name: img.alt, value: number.data }] : [];
}

const readTiles = (): Spot[] => Array.from(document.querySelectorAll<HTMLElement>(".mo-kpis > *")).flatMap((t) => read(t, t, t.querySelector(".mo-num")));
const readRows = (): Spot[] => Array.from(document.querySelectorAll<HTMLTableRowElement>(".mo-cascade tbody > tr")).flatMap((r) => read(r, r.cells[1] ?? r, r.cells[r.cells.length - 1] ?? null));

/** Whether any of it can be seen inside whatever it scrolls in. */
function showing({ el }: Spot): boolean {
	const box = el.getBoundingClientRect();
	const area = el.closest(".overflow-y-auto")?.getBoundingClientRect();
	const top = Math.max(0, area?.top ?? 0);
	const bottom = Math.min(window.innerHeight, area?.bottom ?? window.innerHeight);
	return box.width > 0 && box.bottom > top && box.top < bottom;
}

function lookAt({ el, img, label, number, icon }: Spot): Look {
	const box = el.getBoundingClientRect();
	const inside = (r: DOMRect): Place => ({ left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height });
	const words = (t: Text): Words => {
		const range = document.createRange();
		range.selectNodeContents(t);
		const { color, fontFamily, fontSize, fontWeight, fontVariantNumeric, letterSpacing } = getComputedStyle(t.parentElement ?? el);
		return { ...inside(range.getBoundingClientRect()), text: t.data, look: { color, fontFamily, fontSize, fontWeight, fontVariantNumeric, letterSpacing } as CSSStyleDeclaration };
	};
	const { backgroundColor, borderRadius } = getComputedStyle(el);
	return { box, back: backgroundColor, round: borderRadius || "0px", icon: { ...inside(img.getBoundingClientRect()), src: icon }, name: words(label), value: words(number) };
}

const at = (p: Place): Keyframe => ({ left: `${p.left}px`, top: `${p.top}px`, width: `${p.width}px`, height: `${p.height}px` });
/** Words are placed by their middle line, as their size changes on the way. */
const wordsAt = (w: Words): Keyframe => ({ left: `${w.left}px`, top: `${w.top + w.height / 2}px`, fontSize: w.look.fontSize });

/** Sends a see-through copy from one place to the other: the icon, the name and the number each find their own way. */
function fly(from: Look, to: Look, landing: HTMLElement, i: number): void {
	const copy = document.createElement("div");
	copy.className = "mo-pour";
	copy.setAttribute("aria-hidden", "true");
	const icon = document.createElement("img");
	icon.src = to.icon.src;
	icon.alt = "";
	const [name, value] = [to.name, to.value].map((w) => {
		const el = document.createElement("span");
		el.textContent = w.text;
		Object.assign(el.style, w.look);
		return el;
	});
	copy.append(icon, name, value);
	document.body.append(copy);

	const delay = i * STEP_MS;
	const timing: KeyframeAnimationOptions = { duration: FLY_MS, delay, easing: "cubic-bezier(.3,1,.4,1)", fill: "both" };
	const hide = landing.animate([{ opacity: 0 }, { opacity: 0 }], { duration: FLY_MS + delay + 1000 });
	const move = copy.animate([{ ...at(from.box), backgroundColor: from.back, borderRadius: from.round }, { ...at(to.box), backgroundColor: to.back, borderRadius: to.round }], timing);
	const parts = [icon.animate([at(from.icon), at(to.icon)], timing), name.animate([wordsAt(from.name), wordsAt(to.name)], timing), value.animate([wordsAt(from.value), wordsAt(to.value)], timing)];
	const skip = (): void => [...parts, move].forEach((a) => a.finish());
	const land = (): void => {
		hide.cancel();
		copy.remove();
		window.removeEventListener("pointerdown", skip, true);
	};
	move.onfinish = land;
	move.oncancel = land;
	window.addEventListener("pointerdown", skip, { once: true, capture: true });
}

/** Runs `then` as soon as `find` has something, giving up if the page takes too long to change. */
function soon(find: () => Spot[], then: (found: Spot[]) => void): void {
	const started = performance.now();
	const look = (): void => {
		const found = find();
		if (found.length > 0) then(found);
		else if (performance.now() - started < WAIT_MS) requestAnimationFrame(look);
	};
	requestAnimationFrame(look);
}

/**
 * Switches between the stat boxes and the full table. Going to the table, each box on screen stretches out and slides
 * into its own row; coming back, those rows lift out and close up into their boxes.
 */
export function pour(toTable: boolean, change: () => void): void {
	if (!isMotionOn() || typeof document.body.animate !== "function") return change();
	// Measured now, as they are gone once the page changes.
	const leaving = (toTable ? readTiles() : readRows()).filter(showing).map((spot) => ({ ...spot, look: lookAt(spot) }));
	change();
	if (leaving.length === 0) return;
	soon(toTable ? readRows : readTiles, (arriving) => {
		const taken = new Set<number>();
		const pairs = (toTable ? leaving : arriving).flatMap((tile) => {
			const n = rowFor(tile, toTable ? arriving : leaving, taken);
			if (n < 0) return [];
			taken.add(n);
			return [toTable ? { from: leaving[leaving.indexOf(tile as (typeof leaving)[number])], to: arriving[n] } : { from: leaving[n], to: tile }];
		});
		// Each lands where it was always going to be, so it has no entrance of its own to make.
		pairs.forEach(({ to }) => (to.el.style.animation = "none"));
		pairs.filter(({ to }) => toTable || showing(to)).map(({ from, to }) => ({ from: from.look, to: lookAt(to), el: to.el })).forEach((p, i) => fly(p.from, p.to, p.el, i));
	});
}
