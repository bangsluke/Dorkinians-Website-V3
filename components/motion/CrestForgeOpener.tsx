"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { CREST_FEATHERS, CREST_TEXT, CREST_YEAR } from "@/lib/motion/crestPaths";
import { clearParticles, fireSparks } from "@/lib/motion/particles";
import { isMotionOn } from "@/lib/motion/preference";
import { claimEntrance, localDayKey, readSeen, writeSeen } from "@/lib/motion/seen";

const RING_MS = 1150;
const FEATHER_START_MS = 1200;
const FEATHER_GAP_MS = 95;
const STRIKE_MS = FEATHER_START_MS + CREST_FEATHERS.length * FEATHER_GAP_MS + 180;
const LEAVE_MS = STRIKE_MS + 1000;
const END_MS = LEAVE_MS + 420;

/**
 * Crest forge: sparks weld the ring, each feather of the cockerel slams in, and the finished crest flashes.
 * First visit of the day only; any tap or key skips it. Automated browsers go straight to the page.
 */
export default function CrestForgeOpener({ onDone }: { onDone: () => void }) {
	const [playing, setPlaying] = useState(false);
	const [leaving, setLeaving] = useState(false);
	const svgRef = useRef<SVGSVGElement>(null);
	const decided = useRef(false);
	const doneRef = useRef(onDone);
	useEffect(() => {
		doneRef.current = onDone;
	});

	const finish = useCallback(() => {
		clearParticles();
		setPlaying(false);
		doneRef.current();
	}, []);

	useLayoutEffect(() => {
		if (decided.current) return;
		decided.current = true;
		const today = localDayKey(new Date());
		const first = claimEntrance("opener") && readSeen<string>("opener-day") !== today;
		if (isMotionOn() && first && !navigator.webdriver) {
			writeSeen("opener-day", today);
			// eslint-disable-next-line react-hooks/set-state-in-effect -- must cover the page before the first paint
			setPlaying(true);
		} else {
			doneRef.current();
		}
	}, []);

	useEffect(() => {
		if (!playing) return;
		const timers: ReturnType<typeof setTimeout>[] = [];
		const started = performance.now();
		const centre = (): { x: number; y: number; r: number } | null => {
			const b = svgRef.current?.getBoundingClientRect();
			return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2, r: (b.width / 2) * 0.98 } : null;
		};
		const weld = setInterval(() => {
			const k = (performance.now() - started) / RING_MS;
			if (k >= 1) {
				clearInterval(weld);
				return;
			}
			const c = centre();
			if (!c) return;
			const a = k * Math.PI * 2 - Math.PI / 2;
			fireSparks({ x: c.x + Math.cos(a) * c.r, y: c.y + Math.sin(a) * c.r }, { count: 7, speed: 420, life: 480 });
		}, 28);
		CREST_FEATHERS.forEach((_, i) =>
			timers.push(setTimeout(() => fireSparks(centre(), { count: 10, speed: 360, life: 380 }), FEATHER_START_MS + i * FEATHER_GAP_MS + 130)),
		);
		timers.push(setTimeout(() => fireSparks(centre(), { count: 150, speed: 1150, size: 3, life: 950 }), STRIKE_MS));
		timers.push(setTimeout(() => setLeaving(true), LEAVE_MS));
		timers.push(setTimeout(finish, END_MS));
		window.addEventListener("keydown", finish);
		return () => {
			clearInterval(weld);
			timers.forEach(clearTimeout);
			window.removeEventListener("keydown", finish);
		};
	}, [playing, finish]);

	if (!playing) return null;
	const at = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });
	return (
		<div className={`mo-forge ${leaving ? "mo-forge-leaving" : ""}`} data-testid='crest-opener' onClick={finish} role='presentation'>
			<div className='mo-forge-rays' style={at(STRIKE_MS)} />
			<svg ref={svgRef} viewBox='0 0 1024 1024' fill='#f9ed32' className='mo-forge-crest' role='img' aria-label='Dorkinians FC'>
				<circle className='mo-forge-disc' cx='512' cy='512' r='494' fill='#1c8841' style={at(STRIKE_MS - 60)} />
				<circle className='mo-forge-ring' cx='512' cy='512' r='502' fill='none' stroke='#f9ed32' strokeWidth='19' pathLength={1} style={{ animationDuration: `${RING_MS}ms` }} />
				<path className='mo-forge-text' fillRule='evenodd' d={CREST_TEXT} style={at(RING_MS - 250)} />
				{CREST_FEATHERS.map((d, i) => (
					<path key={i} className='mo-forge-feather' d={d} style={{ ...at(FEATHER_START_MS + i * FEATHER_GAP_MS), "--r": `${i % 2 ? 40 : -40}deg` } as CSSProperties} />
				))}
				<path className='mo-forge-text' fillRule='evenodd' d={CREST_YEAR} style={at(STRIKE_MS - 80)} />
			</svg>
			<div className='mo-forge-flash' style={at(STRIKE_MS)} />
			<button type='button' className='mo-forge-skip' onClick={finish}>
				Skip
			</button>
		</div>
	);
}
