"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Reveal from "@/components/motion/Reveal";
import { isMotionOn, useMatchday } from "@/lib/motion/preference";
import { nextSort, sortOrder, type StatSort } from "@/lib/motion/sortStats";

const HEAD = "px-2 md:px-4 py-2 md:py-3 text-white font-semibold text-xs md:text-sm";
const textOf = (cell: Element | undefined): string => (cell?.querySelector(".mo-num > span") ?? cell)?.textContent ?? "";

/**
 * The full table of stats, shared by the player, team and club pages. Rows fold down as it arrives; tapping
 * "Stat" or "Value" sorts it, with every row sliding to its new place. `sortKey` changes when the numbers do,
 * which puts the usual order back.
 */
export default function StatTable<T>({ entries, sortKey, playKey, children }: { entries: [string, T][]; sortKey: string; playKey: string; children: (entry: [string, T]) => ReactNode }) {
	const matchday = useMatchday();
	const body = useRef<HTMLTableSectionElement>(null);
	const before = useRef<Map<Element, number> | null>(null);
	const [sorted, setSorted] = useState<{ key: string; sort: StatSort; order: string[] } | null>(null);
	const now = sorted?.key === sortKey && sorted.order.length === entries.length ? sorted : null;
	const byKey = new Map(entries.map((e) => [e[0], e]));
	const rows = now ? now.order.map((k) => byKey.get(k)).filter((e) => e !== undefined) : entries;

	useLayoutEffect(() => {
		const from = before.current;
		before.current = null;
		if (!from || !body.current || !isMotionOn()) return;
		Array.from(body.current.rows).forEach((row, i) => {
			const y = (from.get(row) ?? row.offsetTop) - row.offsetTop;
			row.animate?.([{ transform: `translateY(${y}px)` }, { transform: "none" }], { duration: 600, delay: Math.min(i, 14) * 35, easing: "cubic-bezier(.3,.9,.3,1)", fill: "backwards" });
		});
	}, [now]);

	const sort = (by: StatSort["by"]): void => {
		if (!body.current) return;
		const trs = Array.from(body.current.rows);
		const next = nextSort(now?.sort ?? null, by);
		const order = sortOrder(
			trs.map((tr) => ({ name: textOf(tr.cells[1]), value: textOf(tr.cells[2]) })),
			next,
		);
		before.current = new Map(trs.map((tr) => [tr, tr.offsetTop]));
		setSorted({ key: sortKey, sort: next, order: order.flatMap((i) => rows[i]?.[0] ?? []) });
	};

	const head = (by: StatSort["by"], label: string): ReactNode => {
		if (!matchday) return label;
		const on = now?.sort.by === by;
		return (
			<button type='button' className='mo-sort' data-on={on} onClick={() => sort(by)}>
				{label}
				<span className='mo-sort-arrow' data-up={on && !now.sort.down} aria-hidden='true'>
					▼
				</span>
			</button>
		);
	};
	const aria = (by: StatSort["by"]) => (!matchday ? undefined : now?.sort.by === by ? (now.sort.down ? "descending" : "ascending") : "none");

	return (
		<Reveal playKey={`table:${playKey}`} length={2200} className='mo-cascade'>
			<table className='w-full bg-white/10 backdrop-blur-sm rounded-lg overflow-hidden'>
				<thead className='sticky top-0 z-10'>
					<tr className='bg-white/20'>
						<th className={`${HEAD} text-left`}>Icon</th>
						<th className={`${HEAD} text-left`} aria-sort={aria("stat")}>
							{head("stat", "Stat")}
						</th>
						<th className={`${HEAD} text-right`} aria-sort={aria("value")}>
							{head("value", "Value")}
						</th>
					</tr>
				</thead>
				<tbody ref={body} className={now ? "mo-sorted" : undefined}>
					{rows.map(children)}
				</tbody>
			</table>
		</Reveal>
	);
}
