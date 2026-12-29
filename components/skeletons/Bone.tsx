"use client";

import { useId, useLayoutEffect, useRef, type CSSProperties } from "react";
import Skeleton, { type SkeletonProps } from "react-loading-skeleton";
import { CockerelMark } from "@/components/motion/Cockerel";
import { rubOut } from "@/lib/motion/rubOut";
import { useMatchday } from "@/lib/motion/preference";
import { cn } from "@/lib/utils/cn";

const size = (v: string | number | undefined): string | undefined => (typeof v === "number" ? `${v}px` : v);

/** Lines of text are scribbled, anything taller is drawn as a box, and round things as a circle. */
export function chalkKind(height: string | number | undefined, circle: boolean): "line" | "box" | "round" {
	if (circle) return "round";
	const px = typeof height === "number" ? height : /^[\d.]+px$/.test(height ?? "") ? parseFloat(height as string) : null;
	return px != null && px <= 28 ? "line" : "box";
}

/**
 * One piece of a loading page. Drawn in chalk, like a team talk, on devices with the new look (the drawing is in
 * app/chalk.css); the grey block it has always been everywhere else. Takes the same props as react-loading-skeleton.
 */
export default function Bone(props: SkeletonProps) {
	const matchday = useMatchday();
	const ref = useRef<HTMLSpanElement>(null);
	// The chalk stays for a moment and fades, so the real thing is seen to take its place.
	useLayoutEffect(() => {
		const el = ref.current;
		const since = performance.now();
		return () => {
			if (el) rubOut(el, performance.now() - since);
		};
	}, [matchday]);
	// Each piece keeps its own time, so the page is never rubbed out all at once.
	const late = [...useId()].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 900, 0);
	if (!matchday) return <Skeleton {...props} />;
	const { height, width, circle = false, className, style, count = 1, containerClassName } = props;
	const kind = chalkKind(height, circle);
	const box = { width: size(width) ?? "100%", height: size(height), "--late": `${late}ms`, ...style } as CSSProperties;
	return (
		<span ref={ref} className={containerClassName} aria-live='polite' aria-busy='true'>
			{Array.from({ length: Math.max(1, Math.ceil(count)) }, (_, i) => (
				<span key={i} className={cn("chalk", `chalk-${kind}`, className)} style={box} aria-hidden='true' />
			))}
		</span>
	);
}

/** A shirt with nobody's name on it yet, jogging on the spot. */
export function WarmUpShirt({ index }: { index: number }) {
	return (
		<span className='chalk-shirt' style={{ "--i": index } as CSSProperties} aria-hidden='true'>
			{/* eslint-disable-next-line @next/next/no-img-element -- small static shirt, already used by the real pitch */}
			<img src='/totw-images/Kit.svg' alt='' width={48} height={48} />
		</span>
	);
}

/** A medal that has not been given its colour yet, spinning. */
export function BlankMedal({ index }: { index: number }) {
	return (
		<span className='chalk-medal' style={{ "--i": index } as CSSProperties} aria-hidden='true'>
			<CockerelMark size={18} color='rgba(255,255,255,.6)' />
		</span>
	);
}
