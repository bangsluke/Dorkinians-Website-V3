"use client";

import { FocusTrap } from "@headlessui/react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { growFrom, shrinkBack } from "@/lib/motion/grow";

interface ModalWrapperProps {
	isOpen: boolean;
	onClose: () => void;
	children: React.ReactNode;
	backdropClassName?: string;
	modalClassName?: string;
	ariaLabel?: string;
	ariaLabelledBy?: string;
	/** React 19: `useRef<T>(null)` is `RefObject<T | null>`; keep null in the type. */
	initialFocusRef?: React.RefObject<HTMLElement | null>;
	/** Off for pop-ups that arrive in a way of their own. */
	grows?: boolean;
}

export default function ModalWrapper({
	isOpen,
	onClose,
	children,
	backdropClassName = "fixed inset-0 bg-black/50 z-50",
	modalClassName = "",
	ariaLabel,
	ariaLabelledBy,
	initialFocusRef,
	grows = true,
}: ModalWrapperProps) {
	const previousActiveElementRef = useRef<HTMLElement | null>(null);

	const dialogRef = useRef<HTMLDivElement>(null);
	const backdropRef = useRef<HTMLDivElement>(null);

	// Grows out of whatever was tapped, and goes back into it on the way out.
	useLayoutEffect(() => {
		const dialog = dialogRef.current;
		const backdrop = backdropRef.current;
		if (!isOpen || !dialog) return;
		const grown = grows ? growFrom(dialog) : null;
		return () => {
			if (grown) shrinkBack(dialog, backdrop, grown);
		};
	}, [isOpen, grows]);

	// Track the element that had focus before modal opened
	useEffect(() => {
		if (isOpen) {
			previousActiveElementRef.current = document.activeElement as HTMLElement;
		}
	}, [isOpen]);

	// Handle ESC key
	useEffect(() => {
		if (!isOpen) return;

		const handleEscape = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				onClose();
			}
		};

		document.addEventListener("keydown", handleEscape);
		return () => {
			document.removeEventListener("keydown", handleEscape);
		};
	}, [isOpen, onClose]);

	// Return focus to previous element when modal closes
	useEffect(() => {
		if (!isOpen && previousActiveElementRef.current) {
			// Use setTimeout to ensure modal is fully closed before focusing
			setTimeout(() => {
				previousActiveElementRef.current?.focus();
			}, 0);
		}
	}, [isOpen]);

	if (!isOpen) return null;

	return (
		<AnimatePresence>
			{isOpen && (
				<>
					{/* Backdrop */}
					<motion.div
						ref={backdropRef}
						className={backdropClassName}
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						onClick={onClose}
						aria-hidden="true"
					/>

					{/* Modal with Focus Trap */}
					<FocusTrap initialFocus={initialFocusRef}>
						<motion.div
							ref={dialogRef}
							role="dialog"
							aria-modal="true"
							aria-label={ariaLabel}
							aria-labelledby={ariaLabelledBy}
							className={modalClassName}
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							exit={{ opacity: 0 }}
							onClick={(e) => e.stopPropagation()}>
							{children}
						</motion.div>
					</FocusTrap>
				</>
			)}
		</AnimatePresence>
	);
}
