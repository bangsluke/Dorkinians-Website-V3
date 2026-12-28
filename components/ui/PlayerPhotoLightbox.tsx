"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { fireSparks } from "@/lib/motion/particles";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";

interface PlayerPhotoLightboxProps {
	playerName: string;
	thumbSrc: string;
	fullSrc: string;
	credit?: string;
	/** The thumbnail it steps out of and drops back into. */
	fromRef?: RefObject<HTMLElement | null>;
	onClose: () => void;
}

/** The move that lays `frame` exactly over `from`. */
function over(from: Element | null | undefined, frame: Element): string | null {
	const a = from?.getBoundingClientRect();
	const b = frame.getBoundingClientRect();
	if (!a || a.width === 0 || b.width === 0) return null;
	return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`;
}

/**
 * Full-screen view of a player photo: 96vw square on mobile, 96vh square on desktop.
 * Clicking anywhere outside the photo (or pressing Escape) closes it.
 * Rendered above the existing popups (z 9999/10000) because it is also used inside them.
 */
export default function PlayerPhotoLightbox({ playerName, thumbSrc, fullSrc, credit, fromRef, onClose }: PlayerPhotoLightboxProps) {
	const [fullLoaded, setFullLoaded] = useState(false);
	const dialogRef = useRef<HTMLDivElement>(null);
	const frameRef = useRef<HTMLDivElement>(null);
	const leaving = useRef(false);
	const matchday = useMatchday();
	const motionOn = useMotionOn();

	useLayoutEffect(() => {
		const frame = frameRef.current;
		if (!motionOn || !frame) return;
		const start = over(fromRef?.current, frame);
		if (!start) return;
		const run = frame.animate([{ transform: start }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.25,1.25,.45,1)" });
		const sparks = setTimeout(() => fireSparks(frame, { count: 30, speed: 620 }), 620);
		return () => {
			run.cancel();
			clearTimeout(sparks);
		};
		// Only as it opens.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const leave = useCallback(() => {
		if (leaving.current) return;
		const frame = frameRef.current;
		const end = motionOn && frame ? over(fromRef?.current, frame) : null;
		if (!frame || !end) return onClose();
		leaving.current = true;
		dialogRef.current?.animate([{ backgroundColor: "rgba(0,0,0,.7)" }, { backgroundColor: "rgba(0,0,0,0)" }], { duration: 260, fill: "forwards" });
		const run = frame.animate([{ transform: "none" }, { transform: end }], { duration: 260, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
		run.onfinish = onClose;
		run.oncancel = onClose;
	}, [fromRef, motionOn, onClose]);

	// Escape closes only the lightbox, not a parent popup: listen in the capture phase on
	// window (before the document-level listener in ModalWrapper) and stop the event there.
	useEffect(() => {
		const handleKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				e.stopPropagation();
				e.preventDefault();
				leave();
			}
		};
		window.addEventListener("keydown", handleKey, true);
		return () => window.removeEventListener("keydown", handleKey, true);
	}, [leave]);

	// Lock background scrolling while open; restore whatever was there before.
	useEffect(() => {
		const previous = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		dialogRef.current?.focus({ preventScroll: true });
		return () => {
			document.body.style.overflow = previous;
		};
	}, []);

	if (typeof window === "undefined") return null;

	return createPortal(
		<motion.div
			ref={dialogRef}
			role='dialog'
			aria-modal='true'
			aria-label={`Photo of ${playerName}`}
			tabIndex={-1}
			data-testid='player-photo-lightbox'
			className='fixed inset-0 z-[10050] flex flex-col items-center justify-center bg-black/70 outline-none'
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			transition={{ duration: 0.15 }}
			onClick={(e) => {
				// Portal events still bubble through the React tree: keep this click from
				// reaching a parent popup's backdrop handler.
				e.stopPropagation();
				leave();
			}}>
			<motion.div
				ref={frameRef}
				className='relative w-[96vw] h-[96vw] md:w-[min(96vh,96vw)] md:h-[min(96vh,96vw)] overflow-hidden rounded-2xl shadow-2xl bg-black/40'
				initial={motionOn ? false : { scale: 0.9 }}
				animate={{ scale: 1 }}
				transition={{ type: "spring", stiffness: 320, damping: 28 }}
				onClick={(e) => e.stopPropagation()}>
				{/* Thumbnail is already cached: show it instantly, then swap in the full-size image. */}
				{/* eslint-disable-next-line @next/next/no-img-element -- remote CDN image, resized by Netlify Image CDN */}
				<img src={thumbSrc} alt='' aria-hidden className='absolute inset-0 h-full w-full object-cover blur-[2px]' />
				{/* eslint-disable-next-line @next/next/no-img-element -- remote CDN image, resized by Netlify Image CDN */}
				<img
					src={fullSrc}
					alt={`Photo of ${playerName}`}
					decoding='async'
					onLoad={() => setFullLoaded(true)}
					className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${fullLoaded ? "opacity-100" : "opacity-0"}`}
				/>
				{matchday ? (
					<div className={`sc-frame ${motionOn ? "sc-frame-in" : ""}`}>
						<i />
						<p>{playerName}</p>
						<svg aria-hidden='true'>
							<rect x='3' y='3' rx='13' pathLength={1} />
						</svg>
					</div>
				) : null}
				{credit && (
					<p className='absolute bottom-2 right-3 rounded bg-black/50 px-2 py-0.5 text-[10px] md:text-xs text-white/80'>
						Photo: {credit}
					</p>
				)}
			</motion.div>
		</motion.div>,
		document.body,
	);
}
