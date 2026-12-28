"use client";

import { useLayoutEffect, useRef } from "react";
import { useRevealState } from "@/components/motion/Reveal";
import { step } from "@/components/motion/scenes/shared";
import { isMotionOn } from "@/lib/motion/preference";

type Point = { x: number; y: number; cx?: number; cy?: number };
type RadarShapeProps = {
	points?: Point[];
	stroke?: string;
	fill?: string;
	fillOpacity?: number;
	/** Position among the shapes on this chart. */
	order: number;
	/** How many shapes there are, so a full chart still finishes in time. */
	count: number;
	/** pull: each corner is pulled out in turn. spin: the whole shape spins in. */
	entrance: "pull" | "spin";
};

const CORNER_MS = 620;

function elastic(t: number): number {
	return t <= 0 ? 0 : t >= 1 ? 1 : 1 + Math.pow(2, -9 * t) * Math.sin(((t * 10 - 0.75) * 2 * Math.PI) / 3.4);
}

const textOf = (pts: Point[]): string => pts.map((p) => `${p.x},${p.y}`).join(" ");

/** One player's or team's shape on a recharts radar chart (pass it as `shape`). It rests as the plain shape; when the numbers change it pulls itself into the new one. */
export default function RadarShape({ points = [], stroke, fill, fillOpacity = 0.3, order, count, entrance }: RadarShapeProps) {
	const root = useRef<SVGGElement>(null);
	const shown = useRef<Point[] | null>(null);
	const state = useRevealState();
	const middle = { x: points[0]?.cx ?? 0, y: points[0]?.cy ?? 0 };
	const key = textOf(points);

	useLayoutEffect(() => {
		const g = root.current;
		const shape = g?.querySelector("polygon");
		if (!g || !shape || points.length === 0) return;
		const dots = Array.from(g.querySelectorAll("circle"));
		const draw = (pts: Point[]): void => {
			shown.current = pts;
			shape.setAttribute("points", textOf(pts));
			dots.forEach((d, i) => {
				d.setAttribute("cx", String(pts[i]?.x ?? 0));
				d.setAttribute("cy", String(pts[i]?.y ?? 0));
			});
		};
		const atMiddle = points.map(() => middle);
		if (!isMotionOn()) return draw(points);
		const waiting = state === "armed" || state === "idle";
		if (waiting && entrance === "pull") return draw(atMiddle);
		const arriving = state === "play" && entrance === "pull";
		const from = arriving ? atMiddle : shown.current;
		if (waiting || !from || from.length !== points.length || textOf(from) === key) return draw(points);
		const each = arriving ? Math.min(150, 1000 / points.length) : 0;
		const began = performance.now() + (arriving ? 200 + order * (points.length * each + 250) : 0);
		draw(from);
		let raf = 0;
		const frame = (now: number): void => {
			const t = now - began;
			draw(
				points.map((p, i) => {
					const k = elastic((t - i * each) / CORNER_MS);
					return { x: from[i].x + (p.x - from[i].x) * k, y: from[i].y + (p.y - from[i].y) * k };
				}),
			);
			if (t < CORNER_MS + points.length * each) raf = requestAnimationFrame(frame);
			else draw(points);
		};
		raf = requestAnimationFrame(frame);
		return () => cancelAnimationFrame(raf);
		// `key` stands for the points themselves.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key, state, entrance, order]);

	const gap = Math.min(620, 2800 / Math.max(count, 1));
	return (
		<g
			ref={root}
			className={entrance === "spin" ? "sc-radar-spin" : "sc-radar-pull"}
			style={step(order, { transformOrigin: `${middle.x}px ${middle.y}px`, "--gap": `${gap}ms`, "--dim": `${Math.max(400, gap * (count - order) + 500)}ms` })}>
			<polygon points={key} fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth={2} strokeLinejoin='round' />
			{points.map((p, i) => (
				<circle key={i} cx={p.x} cy={p.y} r={3.5} fill={stroke} />
			))}
		</g>
	);
}
