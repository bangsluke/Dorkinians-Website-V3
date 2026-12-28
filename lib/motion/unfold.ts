import { useLayoutEffect, useRef, type RefObject } from "react";
import { isMotionOn } from "@/lib/motion/preference";

/** Folds new rows out from the one above, like opening a paper map. */
export function foldOut(rows: HTMLElement[]): void {
	if (!isMotionOn()) return;
	rows.forEach((r, i) => r.animate?.([{ opacity: 0, transform: "perspective(500px) rotateX(-88deg)", transformOrigin: "50% 0" }, { opacity: 1, transform: "perspective(500px) rotateX(14deg)", transformOrigin: "50% 0", offset: 0.6 }, { opacity: 1, transform: "none", transformOrigin: "50% 0" }], { duration: 420, delay: Math.min(i, 10) * 45, easing: "ease-out", fill: "backwards" }));
}

/** When a "show more" switch changes, any rows it added to the list unfold. */
export function useFoldedRows(list: RefObject<HTMLElement | null>, shown: boolean): void {
	const before = useRef<{ shown: boolean; rows: Set<Element> } | null>(null);
	useLayoutEffect(() => {
		const rows = Array.from(list.current?.children ?? []) as HTMLElement[];
		const old = before.current;
		before.current = { shown, rows: new Set(rows) };
		if (old && old.shown !== shown) foldOut(rows.filter((r) => !old.rows.has(r)));
	});
}
