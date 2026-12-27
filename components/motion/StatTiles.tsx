"use client";

import type { HTMLAttributes, ReactNode } from "react";
import Reveal from "@/components/motion/Reveal";

/**
 * The one entrance for every grid of number tiles: tiles rise in order, icons do their small thing, and each
 * RollingNumber inside rolls in step with its tile. Use it wherever numbers sit in tiles so pages match.
 */
export default function StatTiles({ playKey, className = "", children, ...rest }: Omit<HTMLAttributes<HTMLDivElement>, "children"> & { playKey: string; children: ReactNode }) {
	return (
		<Reveal playKey={`tiles:${playKey}`} className={`mo-kpis ${className}`} {...rest}>
			{children}
		</Reveal>
	);
}
