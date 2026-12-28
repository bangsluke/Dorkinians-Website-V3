"use client";

import type { HTMLAttributes, ReactNode } from "react";
import Reveal from "@/components/motion/Reveal";

/**
 * The one entrance for every grid of number tiles: tiles rise in order, each icon does its own job in turn, and each
 * RollingNumber inside rolls in step with its tile. Use it wherever numbers sit in tiles so pages match.
 */
export default function StatTiles({ playKey, className = "", children, ...rest }: Omit<HTMLAttributes<HTMLDivElement>, "children"> & { playKey: string; children: ReactNode }) {
	return (
		<Reveal playKey={`tiles:${playKey}`} length={3800} className={`mo-kpis ${className}`} {...rest}>
			{children}
		</Reveal>
	);
}
