"use client";

import type { HTMLAttributes, ReactNode } from "react";
import Reveal from "@/components/motion/Reveal";

/** For any table or list without a scene of its own: a yellow ripple runs down its rows once. */
export default function Ripple({ playKey, className = "", children, ...rest }: Omit<HTMLAttributes<HTMLDivElement>, "children"> & { playKey: string; children: ReactNode }) {
	return (
		<Reveal playKey={`ripple:${playKey}`} length={2000} className={`mo-ripple ${className}`} {...rest}>
			{children}
		</Reveal>
	);
}
