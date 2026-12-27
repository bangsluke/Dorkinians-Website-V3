"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useNavigationStore } from "@/lib/stores/navigation";
import { isMotionOn } from "@/lib/motion/preference";

/** Shown once this far down a page with at least this much more to scroll. */
const SHOW_AFTER = 320;
const LONG_PAGE = 700;

/** Whether a scrolling element is a page, not a menu, table or pop-up. */
function isPage(el: HTMLElement): boolean {
	return el.clientHeight > window.innerHeight * 0.45 && el.clientWidth > window.innerWidth * 0.6 && !el.closest('[role="dialog"], [aria-modal="true"], [role="listbox"]');
}

/** A ring that fills as you scroll a long page. Tap it to fly back to the top. */
export default function TopRing() {
	const pathname = usePathname();
	const page = useNavigationStore((s) => `${s.currentMainPage}/${s.currentStatsSubPage}/${s.currentTOTWSubPage}/${s.currentClubInfoSubPage}`);
	const [shown, setShown] = useState<string | null>(null);
	const scroller = useRef<HTMLElement | null>(null);
	const fill = useRef<SVGCircleElement>(null);
	const arrow = useRef<SVGSVGElement>(null);
	const here = `${pathname}|${page}`;
	const off = pathname?.startsWith("/wrapped") || pathname?.startsWith("/admin");

	useEffect(() => {
		if (off) return;
		let frame = 0;
		const read = (el: HTMLElement): void => {
			frame = 0;
			const room = el.scrollHeight - el.clientHeight;
			if (room < LONG_PAGE || !isPage(el)) {
				if (el === scroller.current) setShown(null);
				return;
			}
			scroller.current = el;
			fill.current?.setAttribute("stroke-dashoffset", String(1 - Math.min(1, Math.max(0, el.scrollTop / room))));
			setShown(el.scrollTop > SHOW_AFTER ? here : null);
		};
		const onScroll = (e: Event): void => {
			const el = e.target === document ? document.documentElement : e.target;
			if (el instanceof HTMLElement && !frame) frame = requestAnimationFrame(() => read(el));
		};
		document.addEventListener("scroll", onScroll, { passive: true, capture: true });
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("scroll", onScroll, true);
		};
	}, [here, off]);

	const top = (): void => {
		const moving = isMotionOn();
		if (moving) arrow.current?.animate?.([{ translate: "0 0" }, { translate: "0 -36px" }], { duration: 250, easing: "ease-in" });
		scroller.current?.scrollTo({ top: 0, behavior: moving ? "smooth" : "auto" });
	};
	const visible = shown === here && !off;
	return (
		<button type='button' className='mo-top' data-shown={visible} data-testid='back-to-top' aria-label='Back to top' aria-hidden={!visible} tabIndex={visible ? 0 : -1} onClick={top}>
			<svg viewBox='0 0 58 58' aria-hidden='true'>
				<g fill='none' strokeWidth='5' transform='rotate(-90 29 29)'>
					<circle cx='29' cy='29' r='25' stroke='rgba(255,255,255,.2)' />
					<circle ref={fill} cx='29' cy='29' r='25' stroke='#f9ed32' strokeLinecap='round' pathLength={1} strokeDasharray='1 1' strokeDashoffset='1' />
				</g>
			</svg>
			<svg ref={arrow} viewBox='0 0 58 58' aria-hidden='true'>
				<path d='M29 39V20M20 28l9-9 9 9' fill='none' stroke='#fff' strokeWidth='4' strokeLinecap='round' strokeLinejoin='round' />
			</svg>
		</button>
	);
}
