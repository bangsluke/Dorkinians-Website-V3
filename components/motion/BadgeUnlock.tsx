"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import BadgeDot from "@/components/stats/BadgeDot";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";
import { useMotionOn } from "@/lib/motion/preference";
import { BADGE_TIERS, badgeTierIndex, newBadges, readSeen, writeSeen } from "@/lib/motion/seen";

type Earned = { badgeKey: string; badgeName: string; description: string; tier: string };
type Moment = Earned & { from: string | null; more: number };

/** When a badge has gone up a tier since this device last looked: each medal flips to the next, then the big moment. */
export default function BadgeUnlock({ playerName, earned }: { playerName: string; earned: Earned[] }) {
	const motionOn = useMotionOn();
	const [moment, setMoment] = useState<Moment | null>(null);
	const [tier, setTier] = useState(0);
	const medalRef = useRef<HTMLDivElement>(null);
	const holdings = JSON.stringify(earned.map((e) => [e.badgeKey, e.tier]).sort());

	useEffect(() => {
		const current: Record<string, string> = {};
		for (const e of earned) if (badgeTierIndex(e.tier) > badgeTierIndex(current[e.badgeKey])) current[e.badgeKey] = e.tier;
		if (Object.keys(current).length === 0) return;
		const key = `badges:${playerName}`;
		const fresh = newBadges(readSeen(key), current).sort((a, b) => badgeTierIndex(b.to) - badgeTierIndex(a.to));
		writeSeen(key, current);
		if (!motionOn || fresh.length === 0) return;
		const top = fresh[0];
		const row = earned.find((e) => e.badgeKey === top.badgeKey && e.tier === top.to);
		if (!row) return;
		// eslint-disable-next-line react-hooks/set-state-in-effect -- decided from what this device saw last time
		setMoment({ ...row, from: top.from, more: fresh.length - 1 });
		setTier(Math.max(0, badgeTierIndex(top.from)));
		// `holdings` stands in for `earned`, which is a new array on every render.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [playerName, holdings, motionOn]);

	const target = moment ? badgeTierIndex(moment.tier) : 0;
	const arrived = tier >= target;
	useEffect(() => {
		if (!moment) return;
		if (arrived) {
			const t = setTimeout(() => {
				fireSparks(medalRef.current, { count: 90, speed: 900 });
				fireConfetti(medalRef.current);
			}, 260);
			return () => clearTimeout(t);
		}
		const t = setTimeout(() => setTier((n) => n + 1), 620);
		return () => clearTimeout(t);
	}, [moment, arrived, tier]);

	useEffect(() => {
		if (!moment) return;
		const close = (e: KeyboardEvent): void => {
			if (e.key === "Escape") setMoment(null);
		};
		document.addEventListener("keydown", close);
		return () => document.removeEventListener("keydown", close);
	}, [moment]);

	if (!moment) return null;
	return createPortal(
		<div className='mo-badge-moment' role='dialog' aria-modal='true' aria-label={`Badge unlocked: ${moment.badgeName}, ${moment.tier}`} data-testid='badge-unlock' onClick={() => setMoment(null)}>
			<p className='text-lg font-bold text-dorkinians-yellow'>Badge unlocked</p>
			<div ref={medalRef} key={tier} className={`mo-medal ${arrived ? "mo-medal-final" : ""}`}>
				<BadgeDot tier={BADGE_TIERS[Math.min(tier, target)]} title='' aria-label='' size='md' />
			</div>
			<p className='text-2xl font-bold text-white'>{moment.badgeName}</p>
			<p className='text-base font-semibold capitalize text-dorkinians-yellow'>{BADGE_TIERS[Math.min(tier, target)]}</p>
			<p className='max-w-xs text-sm text-white/85'>{moment.description}</p>
			{moment.more > 0 ? <p className='text-sm text-white/70'>and {moment.more} more below</p> : null}
			<button type='button' className='mt-4 rounded-lg bg-white/90 px-8 py-3 font-semibold text-black' onClick={() => setMoment(null)}>
				Nice
			</button>
		</div>,
		document.body,
	);
}
