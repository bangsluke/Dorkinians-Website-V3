"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import PlayerPhoto from "@/components/ui/PlayerPhoto";
import PlayerFigure from "@/components/motion/PlayerFigure";
import { useOnReveal, useRevealState } from "@/components/motion/Reveal";
import { CREST_FEATHERS, CREST_TEXT, CREST_YEAR } from "@/lib/motion/crestPaths";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";

/** Style with a position in a sequence, read by app/scenes.css as --i (plus any other custom properties). */
export function step(i: number, more: Record<string, string | number> = {}): CSSProperties {
	return { "--i": i, ...more } as CSSProperties;
}

/** Gap between items so a long list still finishes in `total` ms. */
export function gapFor(count: number, most = 180, total = 1700): number {
	return Math.round(Math.min(most, total / Math.max(1, count)));
}

export function percent(part: number, whole: number): string {
	return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "0%";
}

export function ordinal(n: number): string {
	const tens = n % 100;
	const end = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
	return `${n}${end}`;
}

/** Sparks (or confetti) from whatever it sits in, `at` ms after the section arrives. */
export function Burst({ at, count = 45, speed = 480, confetti = false }: { at: number; count?: number; speed?: number; confetti?: boolean }) {
	const ref = useRef<HTMLSpanElement>(null);
	useOnReveal(() => {
		const t = setTimeout(() => {
			const target = ref.current?.parentElement;
			const spot = target?.getBoundingClientRect();
			const view = target?.closest(".overflow-y-auto")?.getBoundingClientRect();
			// Scrolled away in the meantime: no sparks over the header.
			if (spot && view && (spot.top + spot.height / 2 < view.top || spot.top + spot.height / 2 > view.bottom)) return;
			if (confetti) fireConfetti(target, { count, speed });
			else fireSparks(target, { count, speed });
		}, at);
		return () => clearTimeout(t);
	});
	return <span ref={ref} hidden />;
}

/** The club crest in one colour. */
export function Crest({ size, className, color = "#f9ed32" }: { size: number; className?: string; color?: string }) {
	return (
		<svg width={size} height={size} viewBox='0 0 1024 1024' fill={color} className={className} aria-hidden='true'>
			<circle cx='512' cy='512' r='492' fill='none' stroke={color} strokeWidth='22' />
			<path fillRule='evenodd' d={CREST_TEXT} />
			{CREST_FEATHERS.map((d, i) => (
				<path key={i} d={d} />
			))}
			<path fillRule='evenodd' d={CREST_YEAR} />
		</svg>
	);
}

/** A round player photo, or the floodlit figure when there is no photo. */
export function Face({ name, size = 44, ring = "#f9ed32", className = "", zoom = true }: { name: string | null | undefined; size?: number; ring?: string; className?: string; /** Off when the face is inside a button. */ zoom?: boolean }) {
	return (
		<span className={`sc-face ${className}`} style={{ width: size, height: size, borderColor: ring }}>
			<PlayerFigure name={name} crest={size >= 90} />
			<span className='sc-face-photo'>
				<PlayerPhoto playerName={name} size={size} fallback={false} zoom={zoom} className='!rounded-full !bg-transparent' />
			</span>
		</span>
	);
}

/**
 * A number that steps through `steps` as things land on it, then rests on `value`. The text is React's own;
 * only what it shows for a moment changes, so it is always right once the section has settled.
 */
export function StepCount({ value, steps, start, gap, className }: { value: string; steps: (string | number)[]; start: number; gap: number; className?: string }) {
	const ref = useRef<HTMLSpanElement>(null);
	const latest = useRef(value);
	useEffect(() => {
		latest.current = value;
	});
	useOnReveal(() => {
		const el = ref.current;
		const text = el?.firstChild;
		if (!el || !text || steps.length < 2) return;
		const show = (s: string): void => {
			text.nodeValue = s;
		};
		show(String(steps[0]));
		const timers = steps.slice(1).map((s, i) =>
			setTimeout(() => {
				show(i === steps.length - 2 ? latest.current : String(s));
				el.animate?.([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: Math.min(220, gap), easing: "ease-out" });
			}, start + i * gap),
		);
		return () => {
			timers.forEach(clearTimeout);
			show(latest.current);
		};
	});
	return (
		<span ref={ref} className={`mo-num inline-block tabular-nums ${className ?? ""}`}>
			{value}
		</span>
	);
}

/** Children only while the section is arriving (balls, trails and other props that leave at the end). */
export function WhilePlaying({ children }: { children: ReactNode }) {
	return useRevealState() === "play" ? <>{children}</> : null;
}

/** A whole number that counts up from nothing once, `at` ms after the section arrives. Rests on `value`. */
export function CountUp({ value, at, length = 700, className }: { value: number; at: number; length?: number; className?: string }) {
	const ref = useRef<HTMLSpanElement>(null);
	const latest = useRef(value);
	useEffect(() => {
		latest.current = value;
	});
	useOnReveal(() => {
		const text = ref.current?.firstChild;
		if (!text) return;
		const began = performance.now() + at;
		let raf = 0;
		const frame = (now: number): void => {
			const k = Math.min(1, Math.max(0, (now - began) / length));
			text.nodeValue = Math.round(latest.current * k).toLocaleString();
			if (k < 1) raf = requestAnimationFrame(frame);
		};
		text.nodeValue = "0";
		raf = requestAnimationFrame(frame);
		return () => {
			cancelAnimationFrame(raf);
			text.nodeValue = latest.current.toLocaleString();
		};
	});
	return (
		<span ref={ref} className={`tabular-nums ${className ?? ""}`}>
			{value.toLocaleString()}
		</span>
	);
}
