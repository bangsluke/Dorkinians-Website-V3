"use client";

import { useEffect, useState } from "react";
import { BallShape } from "@/components/motion/Ball";
import { useMatchday } from "@/lib/motion/preference";

const BACK_MS = 2600;

/** The ball goes flat when the phone loses its signal, and is pumped up again when it comes back. */
export default function SignalBall() {
	const released = useMatchday();
	const [state, setState] = useState<"fine" | "flat" | "back">("fine");
	const [hidden, setHidden] = useState(false);

	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const lost = (): void => {
			clearTimeout(timer);
			setHidden(false);
			setState("flat");
		};
		const found = (): void => {
			setState((s) => (s === "flat" ? "back" : s));
			clearTimeout(timer);
			timer = setTimeout(() => setState("fine"), BACK_MS);
		};
		window.addEventListener("offline", lost);
		window.addEventListener("online", found);
		if (navigator.onLine === false) timer = setTimeout(lost, 0);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("offline", lost);
			window.removeEventListener("online", found);
		};
	}, []);

	if (!released) return null;
	const flat = state === "flat";
	return (
		<div role='status'>
			{state === "fine" || hidden ? null : (
				<button type='button' className='mo-signal' data-flat={flat} data-testid='signal-ball' onClick={() => setHidden(true)}>
					<svg width='46' height='46' viewBox='-50 -50 100 100' aria-hidden='true'>
						<g className='mo-signal-ball'>
							<g className='mo-signal-roll'>
								<BallShape />
							</g>
						</g>
					</svg>
					<span>
						<b>{flat ? "Gone a bit flat" : "Pumped up again"}</b>
						{flat ? "You have no signal, so new stats will not load yet." : "You are back online."}
					</span>
				</button>
			)}
		</div>
	);
}
