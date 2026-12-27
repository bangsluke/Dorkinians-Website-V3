"use client";

import { useRef, type ReactNode } from "react";
import { useOnReveal } from "@/components/motion/Reveal";
import { raceLines } from "@/lib/motion/lineRace";

/** Teams race through the seasons: each line is drawn by a dot in its colour. Goes inside a Reveal. */
export default function LineRace({ children }: { children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	useOnReveal(() => (ref.current ? raceLines(ref.current, { duration: 2600 }) : undefined));
	return <div ref={ref}>{children}</div>;
}
