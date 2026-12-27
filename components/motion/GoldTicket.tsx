"use client";

import Link from "next/link";
import { useRef, type MouseEvent } from "react";
import { useAppRouter } from "@/lib/hooks/useAppRouter";
import { CREST_FEATHERS, CREST_TEXT, CREST_YEAR } from "@/lib/motion/crestPaths";
import { fireSparks } from "@/lib/motion/particles";
import { isMotionOn } from "@/lib/motion/preference";

type GoldTicketProps = {
	href: string;
	/** "2026" or "2025/26". */
	label: string;
	/** What a screen reader says, e.g. "Open 2026 Wrapped". */
	name: string;
	"data-testid"?: string;
};

/** When the stub has gone and the ticket has filled the screen. */
const OPEN_AFTER_MS = 760;

/** The gold foil ticket into Wrapped. Tapping it tears off the stub, then the ticket flies at you and Wrapped opens. */
export default function GoldTicket({ href, label, name, ...rest }: GoldTicketProps) {
	const router = useAppRouter();
	const stub = useRef<HTMLSpanElement>(null);
	const tear = (e: MouseEvent<HTMLAnchorElement>): void => {
		const ticket = e.currentTarget;
		// A second tap skips the rest of the tear.
		if (ticket.dataset.torn || !isMotionOn() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		ticket.dataset.torn = "true";
		setTimeout(() => fireSparks(stub.current, { count: 60, speed: 620 }), 180);
		setTimeout(() => router.push(href), OPEN_AFTER_MS);
		// Back on this page later (or a failed navigation): the ticket is whole again.
		setTimeout(() => delete ticket.dataset.torn, 3000);
	};
	return (
		<div className='mo-ticket-stage'>
			<Link href={href} onClick={tear} aria-label={name} className='mo-ticket' {...rest}>
				<span className='mo-ticket-main' aria-hidden='true'>
					<svg viewBox='0 0 1024 1024' className='mo-ticket-crest'>
						<circle cx='512' cy='512' r='490' fill='none' stroke='currentColor' strokeWidth='26' />
						<path fillRule='evenodd' d={CREST_TEXT} />
						{CREST_FEATHERS.map((d, i) => (
							<path key={i} d={d} />
						))}
						<path fillRule='evenodd' d={CREST_YEAR} />
					</svg>
					<span className='mo-ticket-words'>
						<small>Admit one</small>
						<b>{label}</b>
						<b>WRAPPED</b>
					</span>
				</span>
				<span ref={stub} className='mo-ticket-stub' aria-hidden='true'>
					TEAR
					<br />
					TO
					<br />
					OPEN
				</span>
			</Link>
		</div>
	);
}
