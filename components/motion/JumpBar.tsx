"use client";

import { useEffect, useRef, useState } from "react";
import { glideTo, readingAt } from "@/lib/motion/jump";
import { isMotionOn } from "@/lib/motion/preference";

export type JumpSection = { id: string; label: string };

const HEIGHT = 56;

/**
 * A row of buttons that sticks to the top of a long page on a phone. A yellow pill follows the section being read, and
 * a tap goes straight to another. Only sections that are on the page get a button. Wider screens show the page in
 * columns, where there is no single section being read, so it is not there.
 */
export default function JumpBar({ sections }: { sections: JumpSection[] }) {
	const bar = useRef<HTMLElement>(null);
	const row = useRef<HTMLDivElement>(null);
	const pill = useRef<HTMLSpanElement>(null);
	const going = useRef<string | null>(null);
	const stop = useRef<(() => void) | null>(null);
	const [here, setHere] = useState<string[]>(sections.map((s) => s.id));
	const [at, setAt] = useState(sections[0]?.id);

	useEffect(() => {
		const scroller = bar.current?.closest<HTMLElement>(".overflow-y-auto");
		if (!scroller) return;
		let frame = 0;
		const look = (): void => {
			frame = 0;
			const found = sections.flatMap(({ id }) => {
				const el = document.getElementById(id);
				return el && el.offsetHeight > 0 ? [{ id, top: el.getBoundingClientRect().top }] : [];
			});
			found.sort((a, b) => a.top - b.top);
			const ids = found.map((f) => f.id);
			setHere((was) => (was.join() === ids.join() ? was : ids));
			if (found.length === 0) return;
			const ended = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
			const reading = found[ended ? found.length - 1 : readingAt(found.map((f) => f.top), scroller.getBoundingClientRect().top + HEIGHT + 40)].id;
			setAt(going.current ?? reading);
		};
		const soon = (): void => {
			if (!frame) frame = requestAnimationFrame(look);
		};
		look();
		scroller.addEventListener("scroll", soon, { passive: true });
		// Sections arrive, and grow, as their numbers do.
		const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(soon);
		for (const child of Array.from(scroller.children)) sized?.observe(child);
		return () => {
			cancelAnimationFrame(frame);
			scroller.removeEventListener("scroll", soon);
			sized?.disconnect();
		};
	}, [sections]);
	useEffect(() => () => stop.current?.(), []);

	const shown = sections.filter((s) => here.includes(s.id)).sort((a, b) => here.indexOf(a.id) - here.indexOf(b.id));
	const order = shown.map((s) => s.id).join();

	useEffect(() => {
		const list = row.current;
		const chip = list?.querySelector<HTMLElement>("[aria-current]");
		if (!list || !chip || !pill.current) return;
		pill.current.style.width = `${chip.offsetWidth}px`;
		pill.current.style.transform = `translateX(${chip.offsetLeft}px)`;
		list.scrollTo?.({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2, behavior: isMotionOn() ? "smooth" : "auto" });
	}, [at, order]);

	const go = (id: string): void => {
		const scroller = bar.current?.closest<HTMLElement>(".overflow-y-auto");
		const el = document.getElementById(id);
		if (!scroller || !el) return;
		stop.current?.();
		going.current = id;
		setAt(id);
		stop.current = glideTo(scroller, el, HEIGHT + 4, isMotionOn(), () => {
			going.current = null;
		});
	};

	return (
		<nav ref={bar} className='mo-jump md:hidden' aria-label='Sections on this page' data-testid='jump-bar'>
			<div ref={row}>
				<span ref={pill} className='mo-jump-pill' aria-hidden='true' />
				{shown.map((s) => (
					<button key={s.id} type='button' className='house-pill' aria-current={s.id === at ? "location" : undefined} onClick={() => go(s.id)}>
						{s.label}
					</button>
				))}
			</div>
		</nav>
	);
}
