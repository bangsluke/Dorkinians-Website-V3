import { isMotionOn } from "@/lib/motion/preference";

const FLY_MS = 560;
const STEP_MS = 70;
const WAIT_MS = 900;

type Tile = { box: DOMRect; icon: string; name: string; value: string };

function readTile(tile: HTMLElement): Tile | null {
	const img = tile.querySelector("img");
	const box = tile.getBoundingClientRect();
	const number = tile.querySelector(".mo-num > span")?.textContent ?? "";
	if (!img || !number || box.width === 0 || box.bottom < 0 || box.top > window.innerHeight) return null;
	return { box, icon: img.currentSrc || img.src, name: img.alt, value: number };
}

type Stat = { icon: string; name: string; value: string };
const firstNumber = (text: string): string => text.match(/\d[\d,.]*/)?.[0].replace(/,/g, "") ?? "";

/** The row a tile belongs to: the same stat by name, or failing that the same icon beside the same number. */
export function rowFor(tile: Stat, rows: Stat[], taken: ReadonlySet<number>): number {
	const free = (i: number): boolean => !taken.has(i);
	const byName = rows.findIndex((r, i) => free(i) && r.name === tile.name);
	return byName >= 0 ? byName : rows.findIndex((r, i) => free(i) && r.icon === tile.icon && firstNumber(r.value) === firstNumber(tile.value));
}

function fly(tile: Tile, row: HTMLTableRowElement, i: number): void {
	// The rows are still folding down, so go by where they will be.
	const table = row.closest("table");
	const origin = table?.getBoundingClientRect() ?? row.getBoundingClientRect();
	const to = new DOMRect(origin.left, origin.top + (table ? row.offsetTop : 0), row.offsetWidth, row.offsetHeight);
	const copy = document.createElement("div");
	copy.className = "mo-pour";
	copy.setAttribute("aria-hidden", "true");
	const icon = document.createElement("img");
	icon.src = tile.icon;
	icon.alt = "";
	const name = document.createElement("span");
	name.textContent = tile.name;
	const value = document.createElement("b");
	value.textContent = tile.value;
	copy.append(icon, name, value);
	const at = (r: DOMRect) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
	document.body.append(copy);
	const delay = i * STEP_MS;
	const hide = row.animate([{ opacity: 0 }, { opacity: 0 }], { duration: FLY_MS + delay });
	const move = copy.animate([at(tile.box), at(to)], { duration: FLY_MS, delay, easing: "cubic-bezier(.25,1.1,.4,1)", fill: "both" });
	const land = (): void => {
		hide.cancel();
		copy.remove();
	};
	move.onfinish = land;
	move.oncancel = land;
	window.addEventListener("pointerdown", () => move.finish(), { once: true, capture: true });
}

/** Switches from the tiles to the full table, with each box on screen stretching out and sliding into its own row. */
export function pourTiles(change: () => void): void {
	if (!isMotionOn() || typeof document.body.animate !== "function") return change();
	const tiles = Array.from(document.querySelectorAll<HTMLElement>(".mo-kpis > *")).flatMap((t) => readTile(t) ?? []);
	change();
	if (tiles.length === 0) return;
	const started = performance.now();
	const look = (): void => {
		const rows = Array.from(document.querySelectorAll<HTMLTableRowElement>(".mo-cascade tbody > tr"));
		if (rows.length === 0) {
			if (performance.now() - started < WAIT_MS) requestAnimationFrame(look);
			return;
		}
		const known = rows.map((r) => {
			const img = r.querySelector("img");
			return { icon: img?.currentSrc || img?.src || "", name: img?.alt ?? "", value: r.cells[r.cells.length - 1]?.querySelector(".mo-num > span")?.textContent ?? r.cells[r.cells.length - 1]?.textContent ?? "" };
		});
		const taken = new Set<number>();
		tiles.forEach((tile, i) => {
			const at = rowFor(tile, known, taken);
			if (at < 0) return;
			taken.add(at);
			fly(tile, rows[at], i);
		});
	};
	requestAnimationFrame(look);
}
