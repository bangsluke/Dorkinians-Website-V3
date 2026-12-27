"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useCut } from "@/lib/motion/cut";
import { Crest, step } from "@/components/motion/scenes/shared";
import { fireSparks } from "@/lib/motion/particles";
import { wheelYears } from "@/lib/motion/pickHelpers";

/** All measured from the tear. Left alone, the ticket tears itself, so nobody is ever stuck here. */
const WAIT = 5000;
const TEAR = 450;
const LOCK = 2950;
const LEAVE = 4600;

/** Before Wrapped: a ticket drops in to be tapped or cut across; the years then spin past behind it and lock on
 * this one. Another tap skips the rest. */
export default function WrappedOpening({ period, calendar, firstName, onDone }: { period: string; calendar: boolean; firstName: string; onDone: () => void }) {
	const [torn, setTorn] = useState(false);
	const root = useRef<HTMLButtonElement>(null);
	const done = useRef(onDone);
	useEffect(() => {
		done.current = onDone;
	});
	useEffect(() => {
		if (torn) return;
		const t = setTimeout(() => setTorn(true), WAIT);
		return () => clearTimeout(t);
	}, [torn]);
	useEffect(() => {
		if (!torn) return;
		const at = (sel: string): Element | null => root.current?.querySelector(sel) ?? null;
		const timers = [
			setTimeout(() => fireSparks(at(".wo-tear"), { count: 50, speed: 420 }), TEAR),
			setTimeout(() => fireSparks(at(".wo-tear"), { count: 130, speed: 900 }), TEAR + 550),
			setTimeout(() => fireSparks(at(".wo-window"), { count: 130, speed: 900 }), LOCK),
			setTimeout(() => done.current(), LEAVE + 400),
		];
		return () => timers.forEach(clearTimeout);
	}, [torn]);
	const { handlers, wasCut } = useCut(() => setTorn(true));
	const onClick = (): void => {
		if (wasCut()) return;
		if (torn) onDone();
		else setTorn(true);
	};
	const years = wheelYears(period);
	const ticket = (
		<span className='wo-ticket'>
			<span className='wo-main'>
				<Crest size={64} color='#0f1410' />
				<small>Admit one</small>
				<b>{period}</b>
				<b>WRAPPED</b>
			</span>
			<span className='wo-stub'>
				<span>TEAR TO OPEN</span>
			</span>
		</span>
	);
	return (
		<button ref={root} type='button' className='wo' data-testid='wrapped-opening' data-long={period.length > 4} data-torn={torn} aria-label={torn ? "Skip the opening" : "Open your Wrapped"} onClick={onClick} {...handlers} style={{ "--last": years.length - 1 } as CSSProperties}>
			<span className='wo-scene' aria-hidden='true'>
				<span className='wo-crest'>
					<Crest size={100} color='#E8C547' />
				</span>
				<span className='wo-window'>
					<span className='wo-wheel'>
						{years.map((y, i) => (
							<b key={y} style={step(i)} data-on={i === years.length - 1}>
								{y}
							</b>
						))}
					</span>
				</span>
				<b className='wo-word'>WRAPPED</b>
				<span className='wo-line'>
					{firstName}, what a {calendar ? "year" : "season"}.
				</span>
			</span>
			<span className='wo-half wo-left' aria-hidden='true'>
				{ticket}
			</span>
			<span className='wo-half wo-right' aria-hidden='true'>
				{ticket}
			</span>
			<span className='wo-hint' aria-hidden='true'>
				Tap the ticket, or cut across it
			</span>
			<i className='wo-tear' aria-hidden='true' />
		</button>
	);
}
