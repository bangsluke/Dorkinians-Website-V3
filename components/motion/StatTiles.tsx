"use client";

import { Children, cloneElement, isValidElement, useCallback, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import Reveal from "@/components/motion/Reveal";
import SeasonPeek from "@/components/motion/SeasonPeek";
import { useMatchday } from "@/lib/motion/preference";
import type { Peek } from "@/lib/motion/seasonPeek";

type Tile = ReactElement<HTMLAttributes<HTMLElement> & { "data-peek"?: string }>;
type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
	playKey: string;
	/** Season charts by box (see lib/motion/seasonPeek.ts). A box with a matching `data-peek` opens its chart when tapped. */
	peeks?: Record<string, Peek>;
	children: ReactNode;
};

/**
 * The one entrance for every grid of number tiles: tiles rise in order, each icon does its own job in turn, and each
 * RollingNumber inside rolls in step with its tile. Use it wherever numbers sit in tiles so pages match.
 */
export default function StatTiles({ playKey, peeks, className = "", children, ...rest }: Props) {
	const matchday = useMatchday();
	const [open, setOpen] = useState<{ key: string; tile: HTMLElement } | null>(null);
	const close = useCallback(() => setOpen(null), []);
	const has = matchday && peeks && Object.keys(peeks).length > 0;
	const tiles = !has
		? children
		: Children.map(children, (child) => {
				const key = isValidElement(child) ? (child as Tile).props["data-peek"] : undefined;
				const peek = key ? peeks[key] : undefined;
				if (!key || !peek) return child;
				const tile = child as Tile;
				const show = (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>): void => setOpen({ key, tile: e.currentTarget });
				return cloneElement(tile, {
					className: `${tile.props.className ?? ""} mo-peekable`,
					role: "button",
					tabIndex: 0,
					"aria-label": `${peek.label} ${peek.total.toLocaleString()}, show each season`,
					onClick: show,
					onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
						if (e.key !== "Enter" && e.key !== " ") return;
						e.preventDefault();
						show(e);
					},
				});
			});
	const peek = has && open ? peeks[open.key] : undefined;
	return (
		<Reveal playKey={`tiles:${playKey}`} length={3800} className={`mo-kpis ${has ? "relative" : ""} ${className}`} {...rest}>
			{tiles}
			{has ? <AnimatePresence>{peek && open ? <SeasonPeek key={open.key} peek={peek} tile={open.tile} onClose={close} /> : null}</AnimatePresence> : null}
		</Reveal>
	);
}
