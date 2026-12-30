"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useState } from "react";
import { BADGE_DEFINITIONS, BADGE_CATEGORY_ORDER, CATEGORY_LABELS, type BadgeDefinition } from "@/lib/badges/catalog";
import {
	buildMilestoneBadgeTooltip,
	buildMilestoneTooltipLines,
	formatBadgeNumber,
	formatBadgeMetricValue,
	shortBadgeValue,
	type MilestoneTooltipLines,
} from "@/lib/badges/badgeTooltip";
import { tierRank } from "@/lib/badges/evaluate";
import BadgeFlip, { type FlipBadge } from "@/components/motion/BadgeFlip";
import BadgeUnlock from "@/components/motion/BadgeUnlock";
import BadgeDot from "@/components/stats/BadgeDot";
import Reveal from "@/components/motion/Reveal";
import { Burst, step } from "@/components/motion/scenes/shared";
import { useMatchday } from "@/lib/motion/preference";
import { TooltipSurface } from "@/components/ui/Tooltip";

export type EarnedBadgeRow = {
	badgeId: string;
	badgeKey: string;
	badgeName: string;
	badgeCategory: string;
	tier: string;
	description: string;
	earnedDate: string | null;
};

export type ProgressRow = {
	badgeKey: string;
	badgeName: string;
	nextTier: string;
	currentValue: number;
	targetValue: number;
	progressPercent: number;
	remaining: number;
};

function mergeEarnedByKey(earned: EarnedBadgeRow[]): Map<string, EarnedBadgeRow> {
	const map = new Map<string, EarnedBadgeRow>();
	for (const e of earned) {
		const prev = map.get(e.badgeKey);
		if (!prev || tierRank(e.tier) > tierRank(prev.tier)) {
			map.set(e.badgeKey, e);
		}
	}
	return map;
}

function toDateValue(iso: string | null): number {
	if (!iso) return Number.NEGATIVE_INFINITY;
	const t = Date.parse(iso);
	return Number.isFinite(t) ? t : Number.NEGATIVE_INFINITY;
}

function getCategoryHeading(category: string): string {
	return CATEGORY_LABELS[category] ?? category;
}

function recentThreshold(def: BadgeDefinition, badge: EarnedBadgeRow): string {
	const tier = def.tiers[badge.tier as keyof typeof def.tiers];
	return tier ? shortBadgeValue(tier.threshold, badge.badgeKey) : "";
}

function tierThresholdLabel(def: BadgeDefinition, badgeKey: string, tier: string): string | undefined {
	const t = def.tiers[tier as keyof typeof def.tiers];
	if (!t) return undefined;
	return formatBadgeMetricValue(t.threshold, badgeKey);
}

const TIER_COLOUR: Record<string, string> = { bronze: "#cd7f32", silver: "#c0c8cc", gold: "#e8c547", diamond: "#9be8ff", none: "#93a59a" };

/** Where someone is on a badge, in a few words: "Gold, 7,760 to diamond". */
export function badgeStanding(tier: string | undefined, prog: Pick<ProgressRow, "nextTier" | "remaining"> | undefined, badgeKey: string): string {
	const has = tier ? tier[0].toUpperCase() + tier.slice(1) : "";
	if (prog && prog.remaining > 0) {
		const left = badgeKey === "fines_paid" ? `£${Math.ceil(prog.remaining).toLocaleString("en-GB")}` : prog.remaining.toLocaleString("en-GB", { maximumFractionDigits: 2 });
		return `${has ? `${has}, ` : ""}${left} to ${prog.nextTier}`;
	}
	return has ? `${has}, the top there is` : "Not started";
}

/** As large as the number can be and still sit inside the badge. */
export function badgeValueSize(label: string): string {
	return label.length <= 2 ? "text-[22px]" : label.length === 3 ? "text-lg" : label.length === 4 ? "text-base" : label.length === 5 ? "text-sm" : "text-xs";
}

function TooltipLineBlock({ lines }: { lines: MilestoneTooltipLines }) {
	const rows = [
		lines.titleLine,
		lines.descriptionLine,
		lines.currentLine,
		lines.nextLine,
		lines.peersLine,
		lines.leaderLine,
	];
	return (
		<div className='text-left text-[11px] leading-snug text-white space-y-1.5'>
			{rows.map((line, i) => (
				<p key={i} className={i === 0 ? "text-dorkinians-yellow font-semibold text-xs" : ""}>
					{line}
				</p>
			))}
		</div>
	);
}

function MilestoneHoverShell({
	lines,
	className,
	children,
	isSmallScreen,
	turnsOver = false,
	onActivate,
}: {
	lines: MilestoneTooltipLines;
	className?: string;
	children: ReactNode;
	isSmallScreen: boolean;
	/** Can be tapped to turn over on any size of screen, not only where there is no hovering. */
	turnsOver?: boolean;
	onActivate: (from: HTMLElement) => void;
}) {
	const tipString = [
		lines.titleLine,
		lines.descriptionLine,
		lines.currentLine,
		lines.nextLine,
		lines.peersLine,
		lines.leaderLine,
	].join("\n");

	return (
		<div
			tabIndex={0}
			role='button'
			onClick={(e) => {
				if (isSmallScreen || turnsOver) {
					e.preventDefault();
					e.stopPropagation();
					onActivate(e.currentTarget);
				}
			}}
			onKeyDown={(e) => {
				if ((isSmallScreen || turnsOver) && (e.key === "Enter" || e.key === " ")) {
					e.preventDefault();
					onActivate(e.currentTarget);
				}
			}}
			className={`group relative outline-none ${className ?? ""} ${isSmallScreen || turnsOver ? "cursor-pointer" : ""}`}>
			{children}
			{!isSmallScreen ? (
				<TooltipSurface className='pointer-events-none absolute bottom-full left-1/2 z-30 mb-1 hidden w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 group-hover:block group-focus-visible:block'>
					<TooltipLineBlock lines={lines} />
				</TooltipSurface>
			) : null}
			<span className='sr-only'>{tipString}</span>
		</div>
	);
}

export default function PlayerBadgeMilestoneGrid({
	playerName,
	earned,
	progress,
	achieverCountsByBadgeKey,
	tierCountsByBadgeKey,
	milestoneValuesByBadgeKey,
	milestoneLeadersByBadgeKey,
}: {
	/** Whose badges these are, so a new one can have its moment on this device. */
	playerName?: string;
	earned: EarnedBadgeRow[];
	progress: ProgressRow[];
	achieverCountsByBadgeKey?: Record<string, number>;
	tierCountsByBadgeKey?: Record<string, Record<string, number>>;
	milestoneValuesByBadgeKey?: Record<string, number>;
	milestoneLeadersByBadgeKey?: Record<string, { playerName: string; value: number }>;
}) {
	const matchday = useMatchday();
	const earnedByKey = mergeEarnedByKey(earned);
	const achieverCounts = achieverCountsByBadgeKey ?? {};
	const tiers = tierCountsByBadgeKey ?? {};
	const statVals = milestoneValuesByBadgeKey ?? {};
	const leaders = milestoneLeadersByBadgeKey ?? {};
	const progressByKey = new Map<string, ProgressRow>();
	for (const p of progress) {
		progressByKey.set(p.badgeKey, p);
	}
	const totalBadges = Object.keys(BADGE_DEFINITIONS).length;
	const unlockedCount = earnedByKey.size;
	const unlockedPercent = totalBadges > 0 ? Math.round((unlockedCount / totalBadges) * 100) : 0;
	const recentlyUnlocked = [...earned].sort(
		(a, b) => toDateValue(b.earnedDate) - toDateValue(a.earnedDate),
	)[0];

	const [isSmallScreen, setIsSmallScreen] = useState(false);
	const [modalLines, setModalLines] = useState<MilestoneTooltipLines | null>(null);
	const [flipped, setFlipped] = useState<FlipBadge | null>(null);

	useEffect(() => {
		const mq = window.matchMedia("(max-width: 767px)");
		const apply = () => setIsSmallScreen(mq.matches);
		apply();
		mq.addEventListener("change", apply);
		return () => mq.removeEventListener("change", apply);
	}, []);

	const openModal = useCallback(
		(lines: MilestoneTooltipLines, from: HTMLElement, tier: string, progress: number | null) => {
			if (matchday) setFlipped({ from: from.getBoundingClientRect(), tier, progress, details: <TooltipLineBlock lines={lines} /> });
			else setModalLines(lines);
		},
		[matchday],
	);
	const closeFlipped = useCallback(() => setFlipped(null), []);

	useEffect(() => {
		if (!modalLines && !flipped) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			setModalLines(null);
			setFlipped(null);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [modalLines, flipped]);

	const buildCtx = useCallback(
		(badgeKey: string, got: EarnedBadgeRow | undefined) => {
			const tierPeerCount =
				got ? tiers[badgeKey]?.[got.tier] : undefined;
			return {
				badgeKey,
				achieverCountAnyTier: achieverCounts[badgeKey],
				tierPeerCount,
				leader: leaders[badgeKey] ?? null,
				currentStatValue: statVals[badgeKey],
			};
		},
		[achieverCounts, leaders, statVals, tiers],
	);

	const getBadgeCurrentValue = useCallback(
		(badgeKey: string, prog?: ProgressRow): number | null => {
			const value = statVals[badgeKey];
			if (typeof value === "number" && Number.isFinite(value)) return value;
			if (prog && typeof prog.currentValue === "number" && Number.isFinite(prog.currentValue)) return prog.currentValue;
			return null;
		},
		[statVals],
	);

	const nextThresholdAfterTier = (def: BadgeDefinition, tier: string): number | null => {
		const order = ["bronze", "silver", "gold", "diamond"];
		const idx = order.indexOf(tier);
		if (idx < 0 || idx >= order.length - 1) return null;
		const nextTier = order[idx + 1] as keyof typeof def.tiers;
		const next = def.tiers[nextTier];
		return next ? next.threshold : null;
	};

	const badgeValueLabel = (
		def: BadgeDefinition,
		badgeKey: string,
		got: EarnedBadgeRow | undefined,
		prog: ProgressRow | undefined,
	): string => {
		const current = getBadgeCurrentValue(badgeKey, prog);
		if (current == null) return "-";
		if (got) {
			if (got.tier === "diamond") return formatBadgeMetricValue(current, badgeKey);
			const next = nextThresholdAfterTier(def, got.tier);
			return next == null
				? formatBadgeMetricValue(current, badgeKey)
				: `${formatBadgeMetricValue(current, badgeKey)} / ${formatBadgeMetricValue(next, badgeKey)}`;
		}
		if (prog) return `${formatBadgeMetricValue(current, badgeKey)} / ${formatBadgeMetricValue(prog.targetValue, badgeKey)}`;
		return formatBadgeMetricValue(current, badgeKey);
	};

	const placeholderValueTextClass = (value: string): string => {
		const normalizedLength = value.replace(/\s+/g, "").length;
		if (normalizedLength >= 11) return "text-[8px]";
		if (normalizedLength >= 8) return "text-[9px]";
		return "text-[10px]";
	};

	const achievementNameTextClass = (name: string): string => {
		const normalizedLength = name.replace(/\s+/g, "").length;
		if (normalizedLength >= 22) return "text-[9px] leading-tight line-clamp-3";
		if (normalizedLength >= 16) return "text-[10px] leading-tight line-clamp-3";
		return "text-[11px] leading-tight line-clamp-3";
	};

	return (
		<div id='player-achievement-badges' className='mt-3 space-y-4' data-testid='player-badge-milestones'>
			{playerName ? <BadgeUnlock playerName={playerName} earned={earned} /> : null}
			<BadgeFlip badge={flipped} onClose={closeFlipped} />
			{modalLines && typeof document !== "undefined"
				? createPortal(
						<div
							className='fixed inset-0 z-[500] flex items-center justify-center p-4 bg-black/75'
							role='dialog'
							aria-modal='true'
							aria-label='Milestone details'
							data-testid='milestone-tooltip-modal'
							onClick={() => setModalLines(null)}>
							<div
								className='max-w-md w-full rounded-xl border border-[#E8C547]/40 bg-[#0f140c] p-4 shadow-2xl ring-1 ring-[#E8C547]/25'
								onClick={(e) => e.stopPropagation()}>
								<TooltipLineBlock lines={modalLines} />
								<button
									type='button'
									className='mt-4 w-full rounded-lg border border-white/20 py-2 text-sm font-medium text-white hover:bg-white/10'
									onClick={() => setModalLines(null)}>
									Close
								</button>
							</div>
						</div>,
						document.body,
					)
				: null}

			<div className='rounded-xl border border-white/10 bg-black/15 p-3'>
				<div className='flex items-center justify-between text-sm'>
					<h5 className='text-white font-semibold'>Achievements</h5>
					<span className='text-white/70'>
						{unlockedCount} / {totalBadges}
					</span>
				</div>
				<div className='mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden'>
					<div
						className='h-full rounded-full bg-dorkinians-yellow transition-all duration-300'
						style={{ width: `${Math.max(0, Math.min(100, unlockedPercent))}%` }}
					/>
				</div>
			</div>

			{recentlyUnlocked ? (
				<div className='relative z-20 overflow-visible rounded-xl border-2 border-[#E8C547]/60 bg-gradient-to-br from-[#E8C547]/45 via-[#E8C547]/28 to-[#b8941f]/18 p-3 md:p-5 shadow-lg shadow-black/30 ring-1 ring-inset ring-[#E8C547]/35 isolate'>
					<p className='text-dorkinians-yellow text-xs font-semibold uppercase tracking-wide'>Recently unlocked</p>
					<div className='mt-2 flex items-center gap-3'>
						{(() => {
							const def = BADGE_DEFINITIONS[recentlyUnlocked.badgeKey];
							const prog = progressByKey.get(recentlyUnlocked.badgeKey);
							const ctx = buildCtx(recentlyUnlocked.badgeKey, recentlyUnlocked);
							const lines = def
								? buildMilestoneTooltipLines(def, recentlyUnlocked, prog, ctx)
								: ({
										titleLine: recentlyUnlocked.badgeName,
										descriptionLine: recentlyUnlocked.description,
										currentLine: "Current value: -.",
										nextLine: "Next tier: -",
										peersLine: "Club milestone counts aren’t available.",
										leaderLine: "Club leader: -",
									} as MilestoneTooltipLines);
							const aria = def
								? buildMilestoneBadgeTooltip(def, recentlyUnlocked, prog, ctx)
								: `${recentlyUnlocked.badgeName} - ${recentlyUnlocked.description}`;
							return (
								<MilestoneHoverShell
									className='shrink-0'
									lines={lines}
									isSmallScreen={isSmallScreen}
									turnsOver={matchday}
									onActivate={(from) => openModal(lines, from, recentlyUnlocked.tier, prog ? prog.progressPercent / 100 : null)}>
									<BadgeDot
										tier={recentlyUnlocked.tier}
										title=''
										aria-label={aria}
										size='md'
										className={matchday ? "mo-badge-dot" : ""}
										labelClass={matchday && def ? `mo-badge-value ${badgeValueSize(recentThreshold(def, recentlyUnlocked))}` : undefined}
										innerLabel={
											matchday && def ? recentThreshold(def, recentlyUnlocked) : def ? tierThresholdLabel(def, recentlyUnlocked.badgeKey, recentlyUnlocked.tier) : undefined
										}
									/>
								</MilestoneHoverShell>
							);
						})()}
						<div className='min-w-0 flex-1'>
							<p className='text-white font-semibold leading-tight'>{recentlyUnlocked.badgeName}</p>
							<p className='text-white/80 text-xs leading-tight'>{recentlyUnlocked.description}</p>
						</div>
						<span className='px-2 py-0.5 rounded bg-black/20 text-dorkinians-yellow text-[10px] font-semibold uppercase'>
							{recentlyUnlocked.tier}
						</span>
					</div>
				</div>
			) : null}

			{BADGE_CATEGORY_ORDER.map((category) => {
				const keys = Object.entries(BADGE_DEFINITIONS)
					.filter(([, def]) => def.category === category)
					.map(([k]) => k);
				if (!keys.length) return null;
				return (
					<Reveal key={category} playKey={`rings:${category}`} length={2600} className='rounded-xl border border-white/10 bg-black/15 p-3'>
						<p className='text-white/90 text-sm font-semibold mb-3'>{getCategoryHeading(category)}</p>
						<div className={matchday ? "mo-badges" : "grid grid-cols-3 md:grid-cols-4 gap-3"}>
							{keys
								.sort((a, b) => {
									const defA = BADGE_DEFINITIONS[a];
									const defB = BADGE_DEFINITIONS[b];
									const gotA = earnedByKey.get(a);
									const gotB = earnedByKey.get(b);
									if (gotA && !gotB) return -1;
									if (!gotA && gotB) return 1;
									if (gotA && gotB) {
										const tierCmp = tierRank(gotB.tier) - tierRank(gotA.tier);
										if (tierCmp !== 0) return tierCmp;
									}
									return defA.name.localeCompare(defB.name);
								})
								.map((badgeKey, place) => {
								const def = BADGE_DEFINITIONS[badgeKey];
								if (!def) return null;
								const got = earnedByKey.get(badgeKey);
								const prog = progressByKey.get(badgeKey);
								const ctx = buildCtx(badgeKey, got);
								const lines = buildMilestoneTooltipLines(def, got, prog, ctx);
								const aria = buildMilestoneBadgeTooltip(def, got, prog, ctx);
								const innerValue = badgeValueLabel(def, badgeKey, got, prog);
								const shell = {
									lines,
									isSmallScreen,
									turnsOver: matchday,
									onActivate: (from: HTMLElement) => openModal(lines, from, got?.tier ?? "none", prog ? prog.progressPercent / 100 : null),
								};
								if (matchday) {
									const now = getBadgeCurrentValue(badgeKey, prog);
									const short = now == null ? "-" : shortBadgeValue(now, badgeKey);
									return (
										<MilestoneHoverShell key={badgeKey} {...shell} className='mo-badge'>
											<span className='relative flex-none' style={step(place)}>
												{got ? (
													<BadgeDot tier={got.tier} title='' aria-label={aria} size='md' className='mo-badge-dot' innerLabel={short} labelClass={`mo-badge-value ${badgeValueSize(short)}`} />
												) : (
													<span className='mo-badge-dot grid place-items-center rounded-full border-2 border-dashed border-white/40 bg-black/15'>
														<span className={`mo-badge-value text-white ${badgeValueSize(short)}`}>{short}</span>
													</span>
												)}
												{!prog && got ? <Burst at={place * 80 + 700} count={30} speed={360} /> : null}
											</span>
											<span className='mo-badge-line'>
												<b>{def.name}</b>
												<i style={step(place, { "--tier": TIER_COLOUR[got?.tier ?? "none"] ?? TIER_COLOUR.none })} aria-hidden='true'>
													<i style={{ width: `${Math.min(100, Math.max(0, prog ? prog.progressPercent : got ? 100 : 0))}%` }} />
												</i>
												<small>{badgeStanding(got?.tier, prog, badgeKey)}</small>
											</span>
										</MilestoneHoverShell>
									);
								}
								return (
									<MilestoneHoverShell
										key={badgeKey}
										{...shell}
										className={`flex flex-col items-center text-center gap-1.5 p-2 rounded-lg ${
											got ? "bg-white/5 border border-white/10" : "border border-dashed border-white/25 bg-transparent"
										} ${isSmallScreen ? "" : "cursor-help"}`}>
										{got ? (
											<BadgeDot tier={got.tier} title='' aria-label={aria} size='md' innerLabel={innerValue} />
										) : (
											<div className='h-12 w-12 min-h-[48px] min-w-[48px] rounded-full border-2 border-dashed border-white/30 flex items-center justify-center bg-black/15'>
												<span
													className={`${placeholderValueTextClass(innerValue)} font-bold text-white/80 tabular-nums px-1 text-center leading-tight max-w-[90%] whitespace-normal break-words`}>
													{innerValue}
												</span>
											</div>
										)}
										<span className={`text-white ${achievementNameTextClass(def.name)}`}>{def.name}</span>
										{got ? (
											<span className='text-[10px] text-dorkinians-yellow capitalize font-semibold'>{got.tier}</span>
										) : prog ? (
											<span className='text-[10px] text-white/65'>
												{prog.remaining > 0
													? `${formatBadgeMetricValue(prog.remaining, badgeKey)} to ${prog.nextTier}`
													: "-"}
											</span>
										) : (
											<span className='text-[10px] text-white/65'>Max tier</span>
										)}
									</MilestoneHoverShell>
								);
							})}
						</div>
					</Reveal>
				);
			})}
		</div>
	);
}
