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
	// The wrapper stays the same with animation off. Animation only switches on after the page has loaded, and a
	// different wrapper would throw away and rebuild everything inside, under the visitor's finger.
	if (!motionOn && !open) return null;
	return (
		<AnimatePresence initial={false}>
			{open ? (
				<motion.div
					className={motionOn ? "mo-unfold" : undefined}
					data-open={tapped}
					initial={{ height: 0, overflow: "hidden" }}
					animate={{ height: "auto", transitionEnd: { overflow: "visible" } }}
					exit={{ height: 0, opacity: 0, overflow: "hidden" }}
					transition={{ duration: motionOn ? 0.34 : 0, ease: [0.3, 0.9, 0.3, 1] }}>
					{children}
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
