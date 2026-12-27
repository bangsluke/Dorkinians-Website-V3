"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { CREST_FEATHERS } from "@/lib/motion/crestPaths";

export function CockerelMark({ size = 96, color = "currentColor", className }: { size?: number; color?: string; className?: string }) {
	return (
		<svg width={size} height={size * 1.15} viewBox='230 170 600 690' fill={color} className={className} aria-hidden='true'>
			{CREST_FEATHERS.map((d, i) => (
				<path key={i} d={d} style={{ "--i": i } as CSSProperties} />
			))}
		</svg>
	);
}

/** The cockerel fills in feather by feather. Holds off for half a second, so quick loads never flash it. */
export default function CockerelLoader({ message, size = 84, delay = 500 }: { message?: string; size?: number; delay?: number }) {
	const [show, setShow] = useState(delay <= 0);
	useEffect(() => {
		if (delay <= 0) return;
		const t = setTimeout(() => setShow(true), delay);
		return () => clearTimeout(t);
	}, [delay]);
	return (
		<div role='status' className='flex flex-col items-center justify-center gap-3 py-8 px-4' data-testid='cockerel-loader' style={{ minHeight: size * 1.15 + 88 }}>
			<div className={`relative transition-opacity duration-200 ${show ? "opacity-100" : "opacity-0"}`}>
				<CockerelMark size={size} color='rgba(255,255,255,.14)' />
				{show ? <CockerelMark size={size} color='#f9ed32' className='mo-feathers absolute inset-0' /> : null}
			</div>
			{message ? <span className='text-white/80 text-sm md:text-base text-center'>{message}</span> : null}
		</div>
	);
}
