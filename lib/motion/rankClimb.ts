"use client";

import { useEffect, type RefObject } from "react";
import { isMotionOn } from "@/lib/motion/preference";
import { readSeen, writeSeen } from "@/lib/motion/seen";

/**
 * When this row has gone up a table since the device last saw it, the row overtakes everyone it has passed.
 * `table` holds rows marked `data-rank-row`, with the one to watch marked `data-rank-row="me"`.
 */
export function useRankClimb(table: RefObject<HTMLElement | null>, key: string | null, rank: number | null): void {
	useEffect(() => {
		if (!key || rank == null || !(rank > 0)) return;
		const before = readSeen<number>(`rank:${key}`);
		writeSeen(`rank:${key}`, rank);
		if (before == null || before <= rank || !isMotionOn()) return;
		const rows = Array.from(table.current?.querySelectorAll<HTMLElement>("[data-rank-row]") ?? []);
		const at = rows.findIndex((r) => r.dataset.rankRow === "me");
		const me = rows[at];
		if (!me || typeof me.animate !== "function") return;
		const passed = rows.slice(at + 1, at + 1 + Math.min(before - rank, 6));
		if (passed.length === 0) return;
		const heights = passed.map((r) => r.offsetHeight);
		const drop = heights.reduce((a, b) => a + b, 0);
		const length = 450 + passed.length * 170;
		me.style.position = "relative";
		me.style.zIndex = "2";
		const climb = me.animate(
			[{ transform: `translateY(${drop}px) scale(1.03)` }, { transform: "translateY(-6px) scale(1.03)", offset: 0.88 }, { transform: "none" }],
			{ duration: length, delay: 350, easing: "cubic-bezier(.4,0,.2,1)", fill: "backwards" },
		);
		climb.onfinish = () => {
			me.style.position = "";
			me.style.zIndex = "";
		};
		passed.forEach((row, i) => {
			row.animate([{ transform: `translateY(${-me.offsetHeight}px)` }, { transform: "none" }], {
				duration: 260,
				delay: 350 + ((passed.length - 1 - i) / passed.length) * (length - 320),
				easing: "ease-in-out",
				fill: "backwards",
			});
		});
	}, [table, key, rank]);
}
