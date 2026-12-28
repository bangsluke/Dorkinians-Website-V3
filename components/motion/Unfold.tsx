"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMotionOn } from "@/lib/motion/preference";

/** Shows its children when `open`. They unfold like a paper map, one from under the other, and fold away again. */
export default function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
	const motionOn = useMotionOn();
	// What was already open when the page appeared stays put. Only a tap unfolds it.
	const [was, setWas] = useState(open);
	const [tapped, setTapped] = useState(false);
	if (was !== open) {
		setWas(open);
		setTapped(true);
	}
	if (!motionOn) return open ? <>{children}</> : null;
	return (
		<AnimatePresence initial={false}>
			{open ? (
				<motion.div
					className='mo-unfold'
					data-open={tapped}
					initial={{ height: 0, overflow: "hidden" }}
					animate={{ height: "auto", transitionEnd: { overflow: "visible" } }}
					exit={{ height: 0, opacity: 0, overflow: "hidden" }}
					transition={{ duration: 0.34, ease: [0.3, 0.9, 0.3, 1] }}>
					{children}
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
