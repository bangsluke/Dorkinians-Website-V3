"use client";

import Link from "next/link";
import { useRef, type MouseEvent } from "react";
import { useAppRouter } from "@/lib/hooks/useAppRouter";
import { CREST_FEATHERS, CREST_TEXT, CREST_YEAR } from "@/lib/motion/crestPaths";
import { useCut } from "@/lib/motion/cut";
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

/** The gold foil ticket into Wrapped. Tap it, click it or cut across it: that tears off the stub, then the ticket flies at you and Wrapped opens. */
export default function GoldTicket({ href, label, name, ...rest }: GoldTicketProps) {
	const router = useAppRouter();
	const stub = useRef<HTMLSpanElement>(null);
	const link = useRef<HTMLAnchorElement>(null);
	const open = (): void => {
		const ticket = link.current;
		if (!ticket || ticket.dataset.torn) return;
		if (!isMotionOn()) return router.push(href);
		ticket.dataset.torn = "true";
		setTimeout(() => fireSparks(stub.current, { count: 60, speed: 620 }), 180);
		setTimeout(() => router.push(href), OPEN_AFTER_MS);
		// Back on this page later (or a failed navigation): the ticket is whole again.
		setTimeout(() => delete ticket.dataset.torn, 3000);
	};
	const { handlers, wasCut } = useCut(open);
	const onClick = (e: MouseEvent<HTMLAnchorElement>): void => {
		if (wasCut()) return e.preventDefault();
		// A second tap skips the rest of the tear; new-tab clicks and calm mode follow the link as usual.
		if (link.current?.dataset.torn || !isMotionOn() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		open();
	};
	return (
		<div className='mo-ticket-stage'>
			<Link ref={link} href={href} draggable={false} onClick={onClick} {...handlers} aria-label={name} className='mo-ticket' {...rest}>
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
