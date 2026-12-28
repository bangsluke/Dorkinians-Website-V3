"use client";

import { useEffect } from "react";
import { startDepth } from "@/lib/motion/depth";
import { startEncores } from "@/lib/motion/encore";
import { foldFlaps } from "@/lib/motion/flaps";
import { rememberPress } from "@/lib/motion/flight";
import SignalBall from "@/components/motion/SignalBall";
import TopRing from "@/components/motion/TopRing";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";

const PRESSABLE = "button, [role='button'], [role='option'], [role='tab'], [data-press]";

/**
 * Site-wide switches for the matchday look: flags on <html> for app/motion.css, and the give in every button.
 * The press is one listener on the document, so no button has to know about it.
 */
export default function MotionRoot() {
	const released = useMatchday();
	const motionOn = useMotionOn();

	useEffect(() => {
		const root = document.documentElement;
		if (released) root.dataset.matchday = "true";
		else delete root.dataset.matchday;
		if (motionOn) root.dataset.motion = "full";
		else delete root.dataset.motion;
	}, [released, motionOn]);

	useEffect(() => {
		if (!motionOn) return;
		// Not until the page has settled: it changes styles on elements React may still be taking over.
		let stop: (() => void) | undefined;
		const timer = setTimeout(() => {
			const stops = [startDepth(), startEncores()];
			stop = () => stops.forEach((s) => s());
		}, 700);
		return () => {
			clearTimeout(timer);
			stop?.();
		};
	}, [motionOn]);

	useEffect(() => {
		if (!motionOn) return;
		let held: { el: HTMLElement; anim: Animation; depth: number } | null = null;
		const release = (): void => {
			if (!held) return;
			const { el, anim, depth } = held;
			held = null;
			anim.cancel();
			el.animate([{ scale: depth }, { scale: 1 + (1 - depth) * 0.6, offset: 0.45 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
		};
		const press = (e: PointerEvent): void => {
			rememberPress(e.clientX, e.clientY, e.target);
			release();
			const el = e.target instanceof Element ? e.target.closest<HTMLElement>(PRESSABLE) : null;
			if (!el || typeof el.animate !== "function" || el.matches(":disabled, [data-no-press]")) return;
			// A wide row gives by the same few pixels as a small button.
			const depth = Math.max(0.88, 1 - 9 / Math.max(el.offsetWidth, 40));
			held = { el, depth, anim: el.animate([{ scale: 1 }, { scale: depth }], { duration: 80, easing: "ease-out", fill: "forwards" }) };
		};
		const choose = (e: MouseEvent): void => {
			const option = e.target instanceof Element ? e.target.closest<HTMLElement>("[role='option']") : null;
			if (option && option.getAttribute("aria-disabled") !== "true") foldFlaps(option);
		};
		document.addEventListener("click", choose, { passive: true, capture: true });
		document.addEventListener("pointerdown", press, { passive: true, capture: true });
		document.addEventListener("pointerup", release, { passive: true, capture: true });
		document.addEventListener("pointercancel", release, { passive: true, capture: true });
		return () => {
			release();
			document.removeEventListener("click", choose, true);
			document.removeEventListener("pointerdown", press, true);
			document.removeEventListener("pointerup", release, true);
			document.removeEventListener("pointercancel", release, true);
		};
	}, [motionOn]);

	return released ? (
		<>
			<TopRing />
			<SignalBall />
		</>
	) : null;
}
