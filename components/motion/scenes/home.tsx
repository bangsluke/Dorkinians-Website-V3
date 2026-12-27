"use client";

import { useRef } from "react";
import { createPortal } from "react-dom";
import { useEffect } from "react";
import Reveal, { useOnReveal } from "@/components/motion/Reveal";
import { step } from "@/components/motion/scenes/shared";
import { fireSparks } from "@/lib/motion/particles";

/* ---------- Previous conversations: a stack that fans out ---------- */

export type PastChat = { id: string | number; question: string; answer: string; time: string };

function FanOut() {
	const ref = useRef<HTMLSpanElement>(null);
	useOnReveal(() => {
		const cards = Array.from(ref.current?.parentElement?.querySelectorAll<HTMLElement>(":scope > button") ?? []);
		const top = cards[0]?.offsetTop ?? 0;
		const runs = cards.slice(1).map((c, k) => {
			const i = k + 1;
			return c.animate([{ transform: `translateY(${top - c.offsetTop + i * 12}px) scale(${1 - i * 0.05})` }, { transform: "none" }], {
				duration: 700,
				delay: 450 + i * 90,
				easing: "cubic-bezier(.3,1.25,.5,1)",
				fill: "backwards",
			});
		});
		return () => runs.forEach((r) => r.cancel());
	});
	return <span ref={ref} hidden />;
}

export function ConversationStack({ chats, onPick }: { chats: PastChat[]; onPick: (question: string) => void }) {
	return (
		<Reveal playKey={`chats:${chats[0]?.id}`} length={1600} className='sc-chats'>
			<FanOut />
			{chats.map((c, i) => (
				<button key={c.id} type='button' style={{ zIndex: 9 - i }} onClick={() => onPick(c.question)}>
					<span className='sc-chat-q'>{c.question}</span>
					<span className='sc-chat-a'>{c.answer}</span>
					<time>{c.time}</time>
				</button>
			))}
		</Reveal>
	);
}

/* ---------- The app landing on a home screen ---------- */

export function InstallLanding({ onDone }: { onDone: () => void }) {
	const slot = useRef<HTMLSpanElement>(null);
	const done = useRef(onDone);
	useEffect(() => {
		done.current = onDone;
	});
	useEffect(() => {
		const land = setTimeout(() => {
			const icon = slot.current;
			const grid = icon?.parentElement;
			if (!icon || !grid) return;
			fireSparks(icon, { count: 90, speed: 640 });
			const at = icon.getBoundingClientRect();
			for (const app of Array.from(grid.children) as HTMLElement[]) {
				if (app === icon) continue;
				const r = app.getBoundingClientRect();
				const dx = r.left - at.left;
				const dy = r.top - at.top;
				const d = Math.hypot(dx, dy) || 1;
				app.animate([{ translate: "0 0" }, { translate: `${(dx / d) * 14}px ${(dy / d) * 14}px` }, { translate: "0 0" }], { duration: 400, delay: d / 2.2, easing: "ease-out" });
			}
		}, 1100);
		const leave = setTimeout(() => done.current(), 4200);
		return () => {
			clearTimeout(land);
			clearTimeout(leave);
		};
	}, []);
	return createPortal(
		<button type='button' className='sc-landing' onClick={onDone} aria-label='Dorkinians is on your home screen. Close'>
			<span className='sc-landing-phone'>
				<span className='sc-landing-apps'>
					{Array.from({ length: 12 }, (_, i) =>
						i === 9 ? (
							<span key={i} ref={slot} className='sc-landing-ours'>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src='/icons/icon-192x192.png' alt='' />
								<b>Dorkinians</b>
							</span>
						) : (
							<i key={i} style={step(i, { opacity: 0.2 + (i % 3) * 0.12 })} />
						),
					)}
				</span>
			</span>
		</button>,
		document.body,
	);
}

/* ---------- Badge progress ring ---------- */

const RING: Record<string, string> = { bronze: "#cd7f32", silver: "#c0c8cc", gold: "#e8c547", diamond: "#9be8ff" };

/** How far along the current tier is; a full ring when there is nothing left to earn. */
export function BadgeRing({ progress, tier, index }: { progress: number; tier: string; index: number }) {
	const p = Math.min(1, Math.max(0, progress));
	return (
		<svg className='sc-ring' viewBox='0 0 80 80' aria-hidden='true' style={step(index)}>
			<circle cx='40' cy='40' r='35' fill='rgba(0,0,0,.35)' stroke='rgba(255,255,255,.16)' strokeWidth='7' />
			{p > 0 ? <circle className='sc-ring-fill' cx='40' cy='40' r='35' fill='none' stroke={RING[tier.toLowerCase()] ?? RING.bronze} strokeWidth='7' strokeLinecap='round' pathLength={100} strokeDasharray={`${p * 100} 200`} transform='rotate(-90 40 40)' /> : null}
		</svg>
	);
}
