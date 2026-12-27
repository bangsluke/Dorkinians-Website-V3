"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type HTMLAttributes, type ReactNode } from "react";
import { isMotionOn, useMotionOn } from "@/lib/motion/preference";
import { claimEntrance } from "@/lib/motion/seen";

/**
 * idle: not decided yet. armed: below the fold, waiting. play: arriving now. done: finished, or never moving.
 * The state is written to `data-mo` on the element, so app/motion.css can do the moving, and shared with
 * children through context for the ones that need JavaScript.
 */
export type RevealState = "idle" | "armed" | "play" | "done";

class RevealController {
	state: RevealState = "idle";
	private subs = new Set<() => void>();
	set(next: RevealState): void {
		if (next === this.state) return;
		this.state = next;
		for (const s of this.subs) s();
	}
	subscribe = (cb: () => void): (() => void) => {
		this.subs.add(cb);
		return () => {
			this.subs.delete(cb);
		};
	};
	get = (): RevealState => this.state;
}

const RevealContext = createContext<RevealController | null>(null);
const neverChanges = (): (() => void) => () => {};

/** State of the nearest Reveal; "done" when there is none, so children just show their finished state. */
export function useRevealState(): RevealState {
	const c = useContext(RevealContext);
	return useSyncExternalStore(c?.subscribe ?? neverChanges, c?.get ?? (() => "done" as RevealState), () => "done" as RevealState);
}

type RevealProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
	/** Plays once per visit for each value of this; include anything that should make it play again. */
	playKey: string;
	/** How long the entrance takes before it is marked finished. */
	length?: number;
	children: ReactNode;
};

/** Plays its children's entrance the first time it is on screen. A plain div when animation is off. */
export default function Reveal({ playKey, length = 2600, children, ...rest }: RevealProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [controller] = useState(() => new RevealController());
	const motionOn = useMotionOn();

	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		const go = (s: RevealState): void => {
			el.dataset.mo = s;
			controller.set(s);
		};
		if (!motionOn || !isMotionOn() || typeof IntersectionObserver === "undefined") {
			go("done");
			return;
		}
		let timer: ReturnType<typeof setTimeout> | undefined;
		let obs: IntersectionObserver | undefined;
		const finish = (): void => {
			clearTimeout(timer);
			go("done");
		};
		const play = (): void => {
			obs?.disconnect();
			if (!claimEntrance(playKey)) {
				go("done");
				return;
			}
			go("play");
			timer = setTimeout(() => go("done"), length);
			// A tap anywhere in the section finishes it.
			el.addEventListener("click", finish, { once: true });
		};
		const r = el.getBoundingClientRect();
		if (r.top < window.innerHeight * 0.92 && r.bottom > 0 && r.height > 0) {
			play();
		} else {
			go("armed");
			obs = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && play(), { rootMargin: "0px 0px -8% 0px" });
			obs.observe(el);
		}
		return () => {
			clearTimeout(timer);
			el.removeEventListener("click", finish);
			obs?.disconnect();
		};
	}, [controller, length, motionOn, playKey]);

	return (
		<RevealContext.Provider value={controller}>
			<div ref={ref} {...rest}>
				{children}
			</div>
		</RevealContext.Provider>
	);
}

/** Runs `fn` when the nearest Reveal starts playing (or straight away when there is none and motion is on). */
export function useOnReveal(fn: () => void | (() => void)): void {
	const state = useRevealState();
	const hasReveal = useContext(RevealContext) != null;
	const fnRef = useRef(fn);
	useEffect(() => {
		fnRef.current = fn;
	});
	const shouldRun = hasReveal ? state === "play" : true;
	useEffect(() => {
		if (!shouldRun || !isMotionOn()) return;
		return fnRef.current() ?? undefined;
	}, [shouldRun]);
}
