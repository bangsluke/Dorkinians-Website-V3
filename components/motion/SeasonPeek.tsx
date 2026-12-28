"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { motion } from "framer-motion";
import { useMotionOn } from "@/lib/motion/preference";
import { peekNote, shortSeason, type Peek } from "@/lib/motion/seasonPeek";

/** A headline box grown into a small chart of its seasons. Tap it, or press Escape, and it shrinks back. */
export default function SeasonPeek({ peek, tile, onClose }: { peek: Peek; tile: HTMLElement; onClose: () => void }) {
	const ref = useRef<HTMLButtonElement>(null);
	const motionOn = useMotionOn();
	const most = Math.max(...peek.seasons.map((s) => s.value), 1);
	const every = Math.ceil(peek.seasons.length / 7);
	const small = { left: tile.offsetLeft, top: tile.offsetTop, width: tile.offsetWidth, height: tile.offsetHeight };
	const area = tile.parentElement;
	const big = { left: 0, top: 0, width: area?.offsetWidth ?? 0, height: Math.max(area?.offsetHeight ?? 0, 200) };

	useLayoutEffect(() => {
		ref.current?.focus({ preventScroll: true });
		return () => tile.focus?.({ preventScroll: true });
	}, [tile]);
	useEffect(() => {
		const key = (e: KeyboardEvent): void => {
			if (e.key === "Escape") onClose();
		};
		document.addEventListener("keydown", key);
		return () => document.removeEventListener("keydown", key);
	}, [onClose]);

	return (
		<motion.button
			ref={ref}
			type='button'
			data-testid='season-peek'
			data-no-press
			className='mo-peek'
			aria-label={`${peek.label} by season: ${peek.seasons.map((s) => `${s.season}, ${s.value.toLocaleString()}`).join("; ")}. Close`}
			onClick={onClose}
			initial={motionOn ? { ...small, opacity: 0.4 } : false}
			animate={{ ...big, opacity: 1 }}
			exit={motionOn ? { ...small, opacity: 0 } : undefined}
			transition={{ duration: motionOn ? 0.38 : 0, ease: [0.22, 1, 0.36, 1] }}>
			<span className='flex w-full items-center gap-3'>
				{/* eslint-disable-next-line @next/next/no-img-element -- same small icon as the box it grew from */}
				<img src={peek.icon} alt='' width={34} height={34} style={{ filter: "brightness(0) invert(1)" }} />
				<span className='min-w-0'>
					<span className='block text-sm text-white/75'>{peek.label}</span>
					<b className='block text-2xl leading-tight tabular-nums'>{peek.total.toLocaleString()}</b>
				</span>
				<span className='ml-auto max-w-[50%] text-right text-sm font-semibold leading-snug'>{peekNote(peek.seasons)}</span>
			</span>
			<span className='mo-peek-bars w-full'>
				{peek.seasons.map((s, i) => (
					<span key={s.season} className={s.value === most ? "best" : undefined} style={{ "--i": i } as CSSProperties}>
						<b className={peek.seasons.length > 8 ? "text-[9px]" : undefined}>{s.value.toLocaleString()}</b>
						<i style={{ height: `${(s.value / most) * 100}%` }} />
						<small className='whitespace-nowrap'>{(peek.seasons.length - 1 - i) % every === 0 ? shortSeason(s.season) : "\u00a0"}</small>
					</span>
				))}
			</span>
		</motion.button>
	);
}
