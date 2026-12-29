"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { BallShape } from "@/components/motion/Ball";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import { useMotionOn } from "@/lib/motion/preference";
import { useEncore } from "@/lib/motion/useEncore";

type Partner = { name: string; matches: number; winRate: number };
export type PartnerMeasure = "bestWinRate" | "mostGames";
const LEG = 0.34;

/** How far along the trail the number sits, from you to them. */
const VALUE_AT = 0.57;

/** The surname, or only the last part of a long one: "La Trobe Roberts" runs into the next player. */
export function surname(name: string): string {
	const parts = name.trim().split(/\s+/);
	const last = parts.slice(1).join(" ");
	return last.length > 11 ? parts[parts.length - 1] : last || name;
}

function initials(name: string): string {
	const parts = name.trim().split(/\s+/);
	return `${parts[0]?.[0] ?? ""}${parts.length > 1 ? parts[parts.length - 1][0] : ""}`.toUpperCase();
}

function Pitch({ player, partners, measure }: { player: string; partners: Partner[]; measure: PartnerMeasure }) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const waiting = motionOn && (state === "armed" || state === "idle");
	/** Goes up by one each time the ball goes round again; 0 while it is resting. */
	const [round, setRound] = useState(0);
	const rounds = useRef(0);
	const ref = useRef<SVGSVGElement>(null);
	const n = partners.length;
	useEncore(ref, () => {
		setRound(++rounds.current);
		const t = setTimeout(() => setRound(0), 200 + n * LEG * 2000 + 200);
		return () => {
			clearTimeout(t);
			setRound(0);
		};
	});
	const passing = motionOn && (state === "play" || round > 0);
	const me = { x: 160, y: 138 };
	const amount = (p: Partner): number => (measure === "bestWinRate" ? p.winRate : p.matches);
	const label = (p: Partner): string => (measure === "bestWinRate" ? `${Math.round(p.winRate)}%` : String(p.matches));
	const most = Math.max(...partners.map(amount), 1);
	const spots = partners.map((p, i) => {
		const a = n === 1 ? -Math.PI / 2 : Math.PI + (Math.PI / 6) + ((Math.PI * 2) / 3) * (i / (n - 1));
		return { ...p, x: me.x + Math.cos(a) * 132, y: me.y + Math.sin(a) * 100, width: 2 + (amount(p) / most) * 9 };
	});
	const xs = [me.x, ...spots.flatMap((s) => [s.x, me.x])];
	const ys = [me.y, ...spots.flatMap((s) => [s.y, me.y])];

	return (
		<svg ref={ref} data-encore='passes' viewBox='0 0 320 178' className='mb-3 w-full max-w-md mx-auto block' role='img' aria-label={`${player} with ${partners.map((p) => `${p.name}, ${measure === "bestWinRate" ? `${label(p)} win rate` : `${p.matches} games`}`).join("; ")}`}>
			<rect x='1' y='1' width='318' height='176' rx='8' fill='#17622f' stroke='rgba(255,255,255,.25)' />
			{[0, 1, 2, 3].map((i) => (
				<rect key={i} x={i * 80 + 1} y='1' width='40' height='176' fill='rgba(255,255,255,.035)' />
			))}
			<path d='M1 178V178M100 177A60 60 0 0 1 220 177' fill='none' stroke='rgba(255,255,255,.22)' strokeWidth='1.5' />
			{spots.map((s, i) => (
				<motion.line
					key={`l-${s.name}`}
					x1={me.x}
					y1={me.y}
					x2={s.x}
					y2={s.y}
					stroke='#f9ed32'
					strokeOpacity='.75'
					strokeLinecap='round'
					strokeWidth={s.width}
					initial={motionOn && state !== "done" ? { pathLength: 0, opacity: 0 } : false}
					animate={waiting ? { pathLength: 0, opacity: 0 } : { pathLength: 1, opacity: 1 }}
					transition={motionOn ? { duration: LEG, delay: 0.2 + i * LEG * 2, ease: "easeOut" } : { duration: 0 }}
				/>
			))}
			{spots.map((s, i) => (
				<g key={s.name} transform={`translate(${s.x} ${s.y})`}>
					<motion.g
						key={round}
						initial={false}
						animate={passing ? { scale: [1, 1.35, 1] } : { scale: 1 }}
						transition={{ duration: 0.34, delay: 0.2 + i * LEG * 2 + LEG }}>
						<circle r='15' fill='#0f0f0f' stroke='#f9ed32' strokeWidth='2' />
						<text fill='#fff' fontSize='12' fontWeight='700' textAnchor='middle' dominantBaseline='central'>
							{initials(s.name)}
						</text>
					</motion.g>
					<text y='-21' fill='#fff' fontSize='12' fontWeight='600' textAnchor='middle' paintOrder='stroke' stroke='#17622f' strokeWidth='3'>
						{surname(s.name)}
					</text>
				</g>
			))}
			{spots.map((s, i) => {
				const wide = label(s).length * 6.6 + 11;
				return (
					<g key={`v-${s.name}`} transform={`translate(${me.x + (s.x - me.x) * VALUE_AT} ${me.y + (s.y - me.y) * VALUE_AT})`} data-testid='partnership-value'>
						<motion.g
							initial={motionOn && state !== "done" ? { scale: 0 } : false}
							animate={waiting ? { scale: 0 } : { scale: motionOn && state === "play" ? [0, 1.25, 1] : 1 }}
							transition={motionOn ? { duration: 0.34, delay: 0.2 + i * LEG * 2 + LEG } : { duration: 0 }}>
							<rect x={-wide / 2} y='-8.5' width={wide} height='17' rx='8.5' fill='#f9ed32' />
							<text fill='#0f0f0f' fontSize='12' fontWeight='800' textAnchor='middle' dominantBaseline='central'>
								{label(s)}
							</text>
						</motion.g>
					</g>
				);
			})}
			<circle cx={me.x} cy={me.y} r='19' fill='#f9ed32' stroke='#0f0f0f' strokeWidth='2' />
			<text x={me.x} y={me.y} fill='#0f0f0f' fontSize='13' fontWeight='800' textAnchor='middle' dominantBaseline='central'>
				{initials(player)}
			</text>
			{passing ? (
				<motion.g
					key={round}
					initial={{ x: me.x, y: me.y, rotate: 0 }}
					animate={{ x: xs, y: ys, rotate: 360 * n }}
					transition={{ duration: LEG * 2 * n, delay: 0.2, ease: "linear" }}>
					<g transform='scale(.15)'>
						<BallShape />
					</g>
				</motion.g>
			) : null}
		</svg>
	);
}

/** You pass the ball to each teammate in turn. The better the win rate (or the more games together), the thicker the line. */
export default function PartnershipPasses({ player, partners, measure, playKey }: { player: string; partners: Partner[]; measure: PartnerMeasure; playKey: string }) {
	const shown = partners.slice(0, 5).map((p) => ({ name: p.name, matches: Math.round(p.matches), winRate: p.winRate }));
	if (shown.length === 0) return null;
	return (
		<Reveal key={playKey} playKey={`passes:${playKey}`} length={400 + shown.length * LEG * 2000} data-testid='partnership-passes'>
			<Pitch player={player} partners={shown} measure={measure} />
		</Reveal>
	);
}
