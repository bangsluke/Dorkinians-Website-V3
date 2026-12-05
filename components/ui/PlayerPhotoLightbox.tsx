"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";

interface PlayerPhotoLightboxProps {
	playerName: string;
	thumbSrc: string;
	fullSrc: string;
	credit?: string;
	onClose: () => void;
}

/**
 * Full-screen view of a player photo: 96vw square on mobile, 96vh square on desktop.
 * Clicking anywhere outside the photo (or pressing Escape) closes it.
 * Rendered above the existing popups (z 9999/10000) because it is also used inside them.
 */
export default function PlayerPhotoLightbox({ playerName, thumbSrc, fullSrc, credit, onClose }: PlayerPhotoLightboxProps) {
	const [fullLoaded, setFullLoaded] = useState(false);
	const dialogRef = useRef<HTMLDivElement>(null);

	// Escape closes only the lightbox, not a parent popup: listen in the capture phase on
	// window (before the document-level listener in ModalWrapper) and stop the event there.
	useEffect(() => {
		const handleKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				e.stopPropagation();
				e.preventDefault();
				onClose();
			}
		};
		window.addEventListener("keydown", handleKey, true);
		return () => window.removeEventListener("keydown", handleKey, true);
	}, [onClose]);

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
				onClose();
			}}>
			<motion.div
				className='relative w-[96vw] h-[96vw] md:w-[min(96vh,96vw)] md:h-[min(96vh,96vw)] overflow-hidden rounded-2xl shadow-2xl bg-black/40'
				initial={{ scale: 0.9 }}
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
