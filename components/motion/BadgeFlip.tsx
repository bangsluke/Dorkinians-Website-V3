"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CockerelMark } from "@/components/motion/Cockerel";
import { useMotionOn } from "@/lib/motion/preference";

const COLOUR: Record<string, string> = { bronze: "#cd7f32", silver: "#c0c8cc", gold: "#e8c547", diamond: "#9be8ff", none: "#93a59a" };

export type FlipBadge = { from: DOMRect; tier: string; progress: number | null; details: ReactNode };

/** The badge that was tapped turns over as it comes forward, with how it is earned and how far along you are on the back. */
export default function BadgeFlip({ badge, onClose }: { badge: FlipBadge | null; onClose: () => void }) {
	if (typeof document === "undefined") return null;
	return createPortal(<AnimatePresence>{badge ? <Card key='badge' badge={badge} onClose={onClose} /> : null}</AnimatePresence>, document.body);
}

function Card({ badge, onClose }: { badge: FlipBadge; onClose: () => void }) {
	const motionOn = useMotionOn();
	const close = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		const back = document.activeElement as HTMLElement | null;
		close.current?.focus({ preventScroll: true });
		return () => back?.focus?.({ preventScroll: true });
	}, []);
	const away = {
		x: badge.from.left + badge.from.width / 2 - window.innerWidth / 2,
		y: badge.from.top + badge.from.height / 2 - window.innerHeight / 2,
		scale: 0.3,
		rotateY: -180,
	};
	return (
		<motion.div
			className='fixed inset-0 z-[500] flex items-center justify-center p-4'
			style={{ perspective: 1100 }}
			role='dialog'
			aria-modal='true'
			aria-label='Milestone details'
			data-testid='milestone-tooltip-modal'
			initial={motionOn ? { backgroundColor: "rgba(0,0,0,0)" } : false}
			animate={{ backgroundColor: "rgba(0,0,0,.75)" }}
			exit={motionOn ? { backgroundColor: "rgba(0,0,0,0)" } : undefined}
			onClick={onClose}>
			<motion.div
				className='mo-badge-card'
				style={{ "--c": COLOUR[badge.tier] ?? COLOUR.none } as CSSProperties}
				initial={motionOn ? away : false}
				animate={{ x: 0, y: 0, scale: 1, rotateY: 0 }}
				exit={motionOn ? { ...away, opacity: 0 } : undefined}
				transition={motionOn ? { duration: 0.5, ease: [0.3, 0.9, 0.3, 1] } : { duration: 0 }}
				onClick={(e) => e.stopPropagation()}>
				<div className='mo-badge-front' aria-hidden='true'>
					<CockerelMark size={90} color='#1a2a1f' />
				</div>
				<div className='mo-badge-back'>
					{badge.details}
					{badge.progress != null ? (
						<div className='mo-badge-bar' role='img' aria-label={`${Math.round(badge.progress * 100)}% of the way to the next one`}>
							<i style={{ width: `${Math.round(Math.min(1, Math.max(0, badge.progress)) * 100)}%` }} />
						</div>
					) : null}
					<button ref={close} type='button' className='pop-close mt-4 min-h-[44px] w-full rounded-lg border border-white/20 text-sm font-medium text-white hover:bg-white/10' onClick={onClose}>
						Close
					</button>
				</div>
			</motion.div>
		</motion.div>
	);
}
