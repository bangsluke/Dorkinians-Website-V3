"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { usePlayerPhoto } from "@/lib/hooks/usePlayerPhotos";
import { getPlayerPhotoUrls } from "@/lib/utils/playerPhoto";
import { cn } from "@/lib/utils/cn";
import PlayerPhotoLightbox from "@/components/ui/PlayerPhotoLightbox";
import PhotoSketch from "@/components/motion/PhotoSketch";
import PlayerFigure from "@/components/motion/PlayerFigure";
import { landFlight } from "@/lib/motion/flight";
import { useMatchday } from "@/lib/motion/preference";

interface PlayerPhotoProps {
	playerName: string | null | undefined;
	/** Rendered width and height in CSS px. */
	size?: number;
	className?: string;
	/** Load eagerly (above-the-fold placements). */
	priority?: boolean;
	/** Called when a photo carried over from the last screen has landed here (see lib/motion/flight.ts). */
	onLand?: () => void;
	/** Show the floodlit figure when there is no photo. Off where the caller draws its own. */
	fallback?: boolean;
	/** Opens full screen when tapped. Off inside something that is itself a button. */
	zoom?: boolean;
}

/**
 * Square, rounded player photo that opens a full-screen lightbox when clicked.
 * A player with no hosted photo gets the floodlit figure instead (nothing on versions without it, or while the manifest loads).
 */
export default function PlayerPhoto({ playerName, size = 96, className, priority = false, onLand, fallback = true, zoom = true }: PlayerPhotoProps) {
	const photo = usePlayerPhoto(playerName);
	const matchday = useMatchday();
	const [open, setOpen] = useState(false);
	// Track which thumbnail has loaded (not a boolean) so switching player re-runs the fade-in.
	const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
	// A thumbnail that fails to load (file removed from the Assets site) hides the photo, never a broken image.
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const preloadedRef = useRef<string | null>(null);

	const urls = photo.status === "ready" ? getPlayerPhotoUrls(photo.slug, photo.entry, size) : null;

	// Start fetching the full-size image as soon as the user shows intent.
	const preloadFull = useCallback(() => {
		if (!urls || preloadedRef.current === urls.full) return;
		preloadedRef.current = urls.full;
		const img = new Image();
		img.decoding = "async";
		img.src = urls.full;
	}, [urls]);

	const close = useCallback(() => {
		setOpen(false);
		setTimeout(() => triggerRef.current?.focus({ preventScroll: true }), 0);
	}, []);

	const ready = photo.status === "ready" && Boolean(playerName);
	useLayoutEffect(() => {
		if (ready && priority) landFlight("photo", triggerRef.current, onLand);
		// Lands once, when the photo first appears.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ready, playerName]);

	if (photo.status !== "ready" || !urls || !playerName || failedSrc === urls.thumb) {
		if (!matchday || !fallback || !playerName) return null;
		if (photo.status === "loading") {
			return (
				<div className={cn("block shrink-0 overflow-hidden rounded-xl", className)} style={{ width: size, height: size }}>
					<PhotoSketch />
				</div>
			);
		}
		return (
			<div data-testid='player-figure' className={cn("sc-figure block shrink-0 overflow-hidden rounded-xl", className)} style={{ width: size, height: size }}>
				<PlayerFigure name={playerName} crest={size >= 90} />
			</div>
		);
	}

	const picture = (
		<>
			{matchday && fallback && loadedSrc !== urls.thumb ? <PhotoSketch className='absolute inset-0' /> : null}
			{/* eslint-disable-next-line @next/next/no-img-element -- remote CDN image, resized by Netlify Image CDN */}
			<img
				src={urls.thumb}
				alt={`Photo of ${playerName}`}
				width={size}
				height={size}
				loading={priority ? "eager" : "lazy"}
				fetchPriority={priority ? "high" : "auto"}
				decoding='async'
				onLoad={() => setLoadedSrc(urls.thumb)}
				onError={() => setFailedSrc(urls.thumb)}
				className={cn(
					"relative h-full w-full object-cover transition-opacity duration-300",
					loadedSrc === urls.thumb ? "opacity-100" : "opacity-0",
				)}
			/>
		</>
	);
	if (!zoom) {
		return (
			<span data-testid='player-photo' data-player={playerName} className={cn("relative block shrink-0 overflow-hidden rounded-xl bg-white/10", className)} style={{ width: size, height: size }}>
				{picture}
			</span>
		);
	}

	return (
		<>
			<button
				ref={triggerRef}
				type='button'
				data-testid='player-photo'
				data-player={playerName}
				aria-label={`View larger photo of ${playerName}`}
				onPointerEnter={preloadFull}
				onPointerDown={preloadFull}
				onFocus={preloadFull}
				onClick={(e) => {
					e.stopPropagation();
					setOpen(true);
				}}
				className={cn(
					"relative block shrink-0 overflow-hidden rounded-xl bg-white/10 cursor-zoom-in transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-field-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
					className,
				)}
				style={{ width: size, height: size }}>
				{picture}
			</button>
			{open && (
				<PlayerPhotoLightbox
					playerName={playerName}
					thumbSrc={urls.thumb}
					fullSrc={urls.full}
					credit={photo.entry.credit}
					fromRef={triggerRef}
					onClose={close}
				/>
			)}
		</>
	);
}
