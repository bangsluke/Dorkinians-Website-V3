"use client";

import { useRef } from "react";
import { createPortal } from "react-dom";
import { useEffect } from "react";
import { step } from "@/components/motion/scenes/shared";
import { fireSparks } from "@/lib/motion/particles";

/* ---------- The app landing on a home screen ---------- */

export function InstallLanding({ onDone }: { onDone: () => void }) {
	const slot = useRef<HTMLSpanElement>(null);
	const done = useRef(onDone);
	useEffect(() => {
		done.current = onDone;
	});
	useEffect(() => {
		const land = setTimeout(() => {
			const icon = slot.current;
			const grid = icon?.parentElement;
			if (!icon || !grid) return;
			fireSparks(icon, { count: 90, speed: 640 });
			const at = icon.getBoundingClientRect();
			for (const app of Array.from(grid.children) as HTMLElement[]) {
				if (app === icon) continue;
				const r = app.getBoundingClientRect();
				const dx = r.left - at.left;
				const dy = r.top - at.top;
				const d = Math.hypot(dx, dy) || 1;
				app.animate([{ translate: "0 0" }, { translate: `${(dx / d) * 14}px ${(dy / d) * 14}px` }, { translate: "0 0" }], { duration: 400, delay: d / 2.2, easing: "ease-out" });
			}
		}, 1100);
		const leave = setTimeout(() => done.current(), 4200);
		return () => {
			clearTimeout(land);
			clearTimeout(leave);
		};
	}, []);
	return createPortal(
		<button type='button' className='sc-landing' onClick={onDone} aria-label='Dorkinians is on your home screen. Close'>
			<span className='sc-landing-phone'>
				<span className='sc-landing-apps'>
					{Array.from({ length: 12 }, (_, i) =>
						i === 9 ? (
							<span key={i} ref={slot} className='sc-landing-ours'>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src='/icons/icon-192x192.png' alt='' />
								<b>Dorkinians</b>
							</span>
						) : (
							<i key={i} style={step(i, { opacity: 0.2 + (i % 3) * 0.12 })} />
						),
					)}
				</span>
			</span>
		</button>,
		document.body,
	);
}
