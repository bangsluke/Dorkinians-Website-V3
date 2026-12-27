"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Centres its content, and shrinks it a little when the box is too short, so nothing is cut off on small phones. */
export default function FitHeight({ children, className = "" }: { children: ReactNode; className?: string }) {
	const box = useRef<HTMLDivElement>(null);
	const inner = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const b = box.current;
		const el = inner.current;
		if (!b || !el) return;
		const fit = (): void => {
			// offsetHeight ignores zoom and transforms, so this is right even while things are flying about.
			let zoom = 100;
			el.style.zoom = "1";
			while (zoom > 60 && (el.offsetHeight * zoom) / 100 > b.clientHeight + 1) {
				zoom -= 4;
				el.style.zoom = String(zoom / 100);
			}
		};
		fit();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(fit);
		ro.observe(b);
		ro.observe(el);
		return () => ro.disconnect();
	}, []);
	return (
		<div ref={box} className={`flex flex-col ${className}`} style={{ justifyContent: "safe center" }}>
			<div ref={inner} className='shrink-0'>
				{children}
			</div>
		</div>
	);
}
