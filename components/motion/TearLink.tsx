"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { useAppRouter } from "@/lib/hooks/useAppRouter";
import { isMotionOn } from "@/lib/motion/preference";

type TearLinkProps = { href: string; className?: string; children: ReactNode; "data-testid"?: string };

/** A link on a ticket: the stub tears off along the perforation, then the page opens. */
export default function TearLink({ href, children, ...rest }: TearLinkProps) {
	const router = useAppRouter();
	const tear = (e: MouseEvent<HTMLAnchorElement>): void => {
		const ticket = e.currentTarget.closest<HTMLElement>("[data-ticket]");
		if (!ticket || !isMotionOn() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		if (ticket.dataset.torn) return;
		ticket.dataset.torn = "true";
		setTimeout(() => router.push(href), 420);
		// Back on this page later (or a failed navigation): the ticket is whole again.
		setTimeout(() => delete ticket.dataset.torn, 2500);
	};
	return (
		<Link href={href} onClick={tear} {...rest}>
			{children}
		</Link>
	);
}
