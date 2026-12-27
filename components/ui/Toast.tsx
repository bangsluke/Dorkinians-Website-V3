"use client";

import { XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useRef, useState } from "react";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastProps {
	message: string;
	type: ToastType;
	duration?: number; // milliseconds, 0 = no auto-dismiss
	onDismiss?: () => void;
	id?: string; // For managing multiple toasts
}

/**
 * Every type shares the same translucent surface; the left accent carries the semantics.
 * Keeps toasts visually consistent with the rest of the dark UI rather than shouting
 * with a solid saturated background.
 */
/** Shared frost for every toast, including update notices. Stronger than the 10% app surface. */
export const TOAST_SURFACE =
	"bg-white/25 backdrop-blur-md border border-[var(--color-border)] text-[var(--color-text-primary)]";

const toastStyles = {
	success: {
		accent: "border-l-2 border-l-[var(--color-success)]",
		icon: "✅",
	},
	error: {
		accent: "border-l-2 border-l-[var(--color-error)]",
		icon: "❌",
	},
	info: {
		accent: "border-l-2 border-l-[var(--color-info)]",
		icon: "ℹ️",
	},
	warning: {
		accent: "border-l-2 border-l-[var(--color-warning)]",
		icon: "⚠️",
	},
};

export default function Toast({ message, type, duration = 5000, onDismiss, id }: ToastProps) {
	const style = toastStyles[type];
	const [entered, setEntered] = useState(false);
	const matchday = useMatchday();

	useEffect(() => {
		const idRaf = requestAnimationFrame(() => setEntered(true));
		return () => cancelAnimationFrame(idRaf);
	}, []);

	useEffect(() => {
		if (duration > 0 && onDismiss) {
			const timer = setTimeout(() => {
				onDismiss();
			}, duration);
			return () => clearTimeout(timer);
		}
	}, [duration, onDismiss]);

	if (matchday) return <TickToast message={message} type={type} onDismiss={onDismiss} />;

	return (
		<div
			key={id}
			className={`w-full max-w-[calc(100vw-1rem)] sm:max-w-md p-3 sm:p-4 rounded-md shadow-lg transition-all duration-200 ease-[cubic-bezier(0,0,0.2,1)] ${TOAST_SURFACE} ${style.accent} ${
				entered ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-6 pointer-events-none"
			}`}
			role={type === "error" ? "alert" : "status"}
		>
			<div className="flex items-center gap-2">
				<span className="flex-shrink-0">{style.icon}</span>
				<span className="font-medium text-sm sm:text-base break-words flex-1">{message}</span>
				{onDismiss && (
					<button
						onClick={onDismiss}
						className="flex-shrink-0 p-1 rounded transition-colors hover:bg-[var(--color-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent focus-visible:ring-[var(--color-field-focus)]"
						aria-label="Dismiss notification"
					>
						<XMarkIcon className="w-4 h-4" />
					</button>
				)}
			</div>
		</div>
	);
}

const MARKS: Record<ToastType, { colour: string; d: string }> = {
	success: { colour: "#1c8841", d: "M10 19l6 6 11-13" },
	info: { colour: "#1c8841", d: "M18 10v.5M18 16v11" },
	// Problems stay calm: grey, no red.
	warning: { colour: "#6b7280", d: "M18 9v11M18 26v.5" },
	error: { colour: "#6b7280", d: "M18 9v11M18 26v.5" },
};

/** A small pill drops in, opens out and draws its tick. Tap it to send it away. */
function TickToast({ message, type, onDismiss }: Pick<ToastProps, "message" | "type" | "onDismiss">) {
	const motionOn = useMotionOn();
	const ref = useRef<HTMLDivElement>(null);
	const mark = MARKS[type];
	const leave = (): void => {
		const run = motionOn ? ref.current?.animate?.([{ translate: "0 0" }, { translate: "0 -150px" }], { duration: 300, easing: "ease-in", fill: "forwards" }) : undefined;
		if (run) run.onfinish = () => onDismiss?.();
		else onDismiss?.();
	};
	return (
		<div ref={ref} className='mo-toast' role={type === "error" ? "alert" : "status"}>
			<svg viewBox='0 0 36 36' aria-hidden='true'>
				<circle cx='18' cy='18' r='18' fill={mark.colour} />
				<path d={mark.d} pathLength={1} fill='none' stroke='#fff' strokeWidth='4' strokeLinecap='round' strokeLinejoin='round' />
			</svg>
			<span className='mo-toast-text'>{message}</span>
			{onDismiss ? (
				<button type='button' onClick={leave} aria-label='Dismiss notification'>
					<XMarkIcon className='h-4 w-4' />
				</button>
			) : null}
		</div>
	);
}
