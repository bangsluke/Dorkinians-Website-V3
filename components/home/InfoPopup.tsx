"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import GoldTicket from "@/components/motion/GoldTicket";
import { useMatchday } from "@/lib/motion/preference";
import { AnimatePresence, motion } from "framer-motion";
import { useFeatureRelease } from "@/lib/features/appVersionGate";
import { useNavigationStore } from "@/lib/stores/navigation";
import { getActiveInfoPopup, type InfoPopupContent } from "@/lib/infoPopup/activeInfoPopup";
import { INFO_POPUP_SESSION_KEY as SESSION_KEY } from "@/lib/infoPopup/sessionKey";

/** How long the pop-up stays fully visible before fading out. */
export const INFO_POPUP_VISIBLE_MS = 3500;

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
		/* storage unavailable: the pop-up may show again, which is harmless */
	}
}

type InfoPopupProps = {
	/**
	 * False while something with priority may still need the screen (the app update prompt). The pop-up
	 * only decides whether to show once this is true, so a version update is always seen first.
	 */
	ready: boolean;
};

/**
 * Top-of-screen announcement shown once per tab session on first load, whenever lib/infoPopup has
 * something to announce (currently Season / Calendar Wrapped). Fades out on its own; hover/focus pauses
 * the timer. Version-gated (RELEASED_FEATURES.wrappedLiveBanner): waits until the device has accepted
 * the update that introduced it.
 */
export default function InfoPopup({ ready }: InfoPopupProps): React.JSX.Element | null {
	const selectedPlayer = useNavigationStore((s) => s.selectedPlayer);
	const isPlayerSelected = useNavigationStore((s) => s.isPlayerSelected);
	/** When the pop-up was triggered; its content is worked out from this date. */
	const [shownAt, setShownAt] = useState<Date | null>(null);
	const [visible, setVisible] = useState(false);
	const [paused, setPaused] = useState(false);
	const remainingMsRef = useRef(INFO_POPUP_VISIBLE_MS);
	const released = useFeatureRelease("wrappedLiveBanner");
	const matchday = useMatchday();

	// Client-only: decide from the visitor's local date, once per session, after the update prompt.
	useEffect(() => {
		if (!ready || !released || hasShownThisSession()) return;
		const now = new Date();
		if (!getActiveInfoPopup(now)) return;
		markShownThisSession();
		setShownAt(now);
		setVisible(true);
	}, [ready, released]);

	useEffect(() => {
		if (!visible || paused) return;
		const startedAt = Date.now();
		const id = window.setTimeout(() => setVisible(false), remainingMsRef.current);
		return () => {
			window.clearTimeout(id);
			remainingMsRef.current = Math.max(0, remainingMsRef.current - (Date.now() - startedAt));
		};
	}, [visible, paused]);

	if (!shownAt) return null;
	// Worked out on each render so the link follows the selected player while the pop-up is up.
	const playerName = isPlayerSelected && typeof selectedPlayer === "string" ? selectedPlayer : null;
	const content: InfoPopupContent | null = getActiveInfoPopup(shownAt, { playerName });
	if (!content) return null;

	return (
		<AnimatePresence>
			{visible ? (
				<motion.div
					key={content.id}
					role='status'
					aria-live='polite'
					data-testid='info-popup'
					data-info-popup-id={content.id}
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
					{matchday && content.ticketLabel && content.link ? (
						<div className='pointer-events-auto w-full'>
							<p className='sr-only'>{content.title}</p>
							<GoldTicket href={content.link.href} label={content.ticketLabel} name={`Open ${content.ticketLabel} Wrapped`} data-testid='info-popup-link' />
						</div>
					) : (
					<div className='pointer-events-auto max-w-xl w-full rounded-xl border-2 border-[#E8C547]/60 bg-[#141a10]/95 px-4 py-3 text-center shadow-lg shadow-black/40 backdrop-blur-sm'>
						<p className='text-[#E8C547] text-sm md:text-base font-semibold'>{content.title}</p>
						<p className='mt-1 text-white/85 text-xs md:text-sm'>
							{content.message}
							{content.link ? (
								<>
									{" "}
									<Link
										href={content.link.href}
										data-testid='info-popup-link'
										className='font-semibold text-[#5DCAA5] underline underline-offset-2 hover:text-[#E8C547]'>
										{content.link.label}
									</Link>
								</>
							) : null}
						</p>
					</div>
					)}
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
