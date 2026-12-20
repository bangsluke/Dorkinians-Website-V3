"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { featureFlags } from "@/config-and-release/config";
import { useFeatureRelease } from "@/lib/features/appVersionGate";
import { useNavigationStore } from "@/lib/stores/navigation";
import {
	getActiveWrappedPromo,
	WRAPPED_LIVE_BANNER_SESSION_KEY as SESSION_KEY,
	type ActiveWrappedPromo,
} from "@/lib/wrapped/seasonWrappedPromo";
import { playerNameToWrappedSlug } from "@/lib/wrapped/slug";

/** How long the banner stays fully visible before fading out. */
export const WRAPPED_LIVE_BANNER_VISIBLE_MS = 3500;

function hasShownThisSession(): boolean {
	try {
		return window.sessionStorage.getItem(SESSION_KEY) === "1";
	} catch {
		return false;
	}
}

function markShownThisSession(): void {
	try {
		window.sessionStorage.setItem(SESSION_KEY, "1");
	} catch {
		/* storage unavailable: banner may show again, which is harmless */
	}
}

/**
 * Top-of-screen announcement shown once per tab session on first load while Season Wrapped (Apr–Aug)
 * or Calendar Wrapped (December) is being promoted. Fades out on its own; hover/focus pauses the timer.
 * Version-gated (RELEASED_FEATURES.wrappedLiveBanner): waits until the device has accepted that update.
 */
export default function WrappedLiveBanner(): React.JSX.Element | null {
	const selectedPlayer = useNavigationStore((s) => s.selectedPlayer);
	const isPlayerSelected = useNavigationStore((s) => s.isPlayerSelected);
	const [promo, setPromo] = useState<ActiveWrappedPromo | null>(null);
	const [visible, setVisible] = useState(false);
	const [paused, setPaused] = useState(false);
	const remainingMsRef = useRef(WRAPPED_LIVE_BANNER_VISIBLE_MS);
	const released = useFeatureRelease("wrappedLiveBanner");

	// Client-only: decide from the visitor's local date, once per session, once the device has the update.
	useEffect(() => {
		if (!released || !featureFlags.seasonWrapped || hasShownThisSession()) return;
		const active = getActiveWrappedPromo(new Date());
		if (!active) return;
		markShownThisSession();
		setPromo(active);
		setVisible(true);
	}, [released]);

	useEffect(() => {
		if (!visible || paused) return;
		const startedAt = Date.now();
		const id = window.setTimeout(() => setVisible(false), remainingMsRef.current);
		return () => {
			window.clearTimeout(id);
			remainingMsRef.current = Math.max(0, remainingMsRef.current - (Date.now() - startedAt));
		};
	}, [visible, paused]);

	if (!promo) return null;

	const playerName = isPlayerSelected && typeof selectedPlayer === "string" ? selectedPlayer.trim() : "";
	const slug = playerName ? playerNameToWrappedSlug(playerName) : "";
	const wrappedHref = slug ? `/wrapped/${slug}?${promo.query}` : null;
	const title =
		promo.period === "calendar" ? `${promo.label} Wrapped Now Live` : `Season ${promo.label} Wrapped Now Live`;

	return (
		<AnimatePresence>
			{visible ? (
				<motion.div
					key='wrapped-live-banner'
					role='status'
					aria-live='polite'
					data-testid='wrapped-live-banner'
					initial={{ opacity: 0, y: -16 }}
					animate={{ opacity: 1, y: 0 }}
					exit={{ opacity: 0, y: -16 }}
					transition={{ duration: 0.5, ease: "easeOut" }}
					// Only a real mouse pauses the fade: on touch screens a tap fires pointerenter with no matching leave.
					onPointerEnter={(e) => {
						if (e.pointerType === "mouse") setPaused(true);
					}}
					onPointerLeave={(e) => {
						if (e.pointerType === "mouse") setPaused(false);
					}}
					onFocusCapture={() => setPaused(true)}
					onBlurCapture={() => setPaused(false)}
					className='fixed inset-x-0 top-0 z-[450] flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pointer-events-none'>
					<div className='pointer-events-auto max-w-xl w-full rounded-xl border-2 border-[#E8C547]/60 bg-[#141a10]/95 px-4 py-3 text-center shadow-lg shadow-black/40 backdrop-blur-sm'>
						<p className='text-[#E8C547] text-sm md:text-base font-semibold'>{title}</p>
						<p className='mt-0.5 text-white/85 text-xs md:text-sm'>
							Visit your player profile to view
							{wrappedHref ? (
								<>
									{" or "}
									<Link
										href={wrappedHref}
										data-testid='wrapped-live-banner-link'
										className='font-semibold text-[#5DCAA5] underline underline-offset-2 hover:text-[#E8C547]'>
										click here
									</Link>
								</>
							) : null}
						</p>
					</div>
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
