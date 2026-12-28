"use client";

import type { ReactNode } from "react";
import TooltipSurface, { FloatingTooltipTrigger } from "@/components/ui/Tooltip";
import { useMatchday } from "@/lib/motion/preference";
import { cn } from "@/lib/utils/cn";

const DOT = "inline-flex items-center justify-center w-4 h-4 text-[10px] rounded-full border border-white/40 text-white/80 outline-none focus-visible:ring-2 focus-visible:ring-dorkinians-yellow/80";

/** The little "i" beside a heading. Tapped, its message opens out of it; on older versions it shows on hover. */
export default function InfoDot({ width = "w-72", children }: { width?: string; children: ReactNode }) {
	const matchday = useMatchday();
	if (matchday) {
		return (
			<FloatingTooltipTrigger interaction='press' label='What this means' className={cn(DOT, "relative cursor-pointer after:absolute after:-inset-3.5 after:content-['']")} tooltip={children}>
				i
			</FloatingTooltipTrigger>
		);
	}
	return (
		<div className='relative group'>
			<span tabIndex={0} className={`${DOT} cursor-help`}>
				i
			</span>
			<TooltipSurface className={`pointer-events-none absolute left-0 top-6 z-20 hidden ${width} group-hover:block group-focus-within:block`}>{children}</TooltipSurface>
		</div>
	);
}
