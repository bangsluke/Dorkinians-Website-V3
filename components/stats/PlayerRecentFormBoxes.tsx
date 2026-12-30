"use client";

import { withPens } from "@/lib/utils/shootout";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import Reveal from "@/components/motion/Reveal";
import { buildMatchRatingBreakdown, type MatchRatingDetail } from "@/lib/utils/matchRatingBreakdown";
import { matchRatingCircleStyle } from "@/lib/utils/matchRatingDisplay";
import { TooltipSurface, TooltipArrow } from "@/components/ui/Tooltip";

export type PlayerFormRecentMatch = {
	fixtureId: string;
	week: string;
	date: string;
	displayScore: number;
	matchRating: number | null;
	fantasyPoints: number;
	class: string;
	minutes: number;
	goals: number;
	assists: number;
	mom: number;
	cleanSheets: number;
	saves: number;
	yellowCards: number;
	redCards: number;
	ownGoals: number;
	conceded: number;
	penaltiesScored: number;
	penaltiesMissed: number;
	penaltiesSaved: number;
	opposition: string;
	homeOrAway: string;
	result: string;
	status?: string | null;
	compType: string;
	goalsScored: number;
	goalsConceded: number;
};

function toDetail(m: PlayerFormRecentMatch): MatchRatingDetail {
	return {
		class: m.class,
		minutes: m.minutes,
		goals: m.goals,
		assists: m.assists,
		mom: m.mom,
		cleanSheets: m.cleanSheets,
		saves: m.saves,
		yellowCards: m.yellowCards,
		redCards: m.redCards,
		ownGoals: m.ownGoals,
		conceded: m.conceded,
		penaltiesScored: m.penaltiesScored,
		penaltiesMissed: m.penaltiesMissed,
		penaltiesSaved: m.penaltiesSaved,
	};
}

function ratingBandPresentation(score: number | null): { className: string; style?: CSSProperties } {
	if (score == null || Number.isNaN(score)) {
		return {
			className: "bg-zinc-800 border-2 border-white/10 text-white",
		};
	}
	return {
		className: "border-2",
		style: matchRatingCircleStyle(score),
	};
}

function formatDate(dateString: string): string {
	if (!dateString) return "";
	try {
		const date = new Date(dateString);
		return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
	} catch {
		return dateString;
	}
}

type Props = {
	/** Newest match first (same order as `/api/player-form` `recentFormMatches`). */
	matchesNewestFirst: PlayerFormRecentMatch[];
};

export default function PlayerRecentFormBoxes({ matchesNewestFirst }: Props) {
	const [showTooltip, setShowTooltip] = useState<number | null>(null);
	const [tooltipPosition, setTooltipPosition] = useState<{
		top: number;
		left: number;
		placement: "above" | "below";
		arrowLeft: number;
	} | null>(null);
	const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const boxRefs = useRef<(HTMLDivElement | null)[]>([]);
	const tooltipRef = useRef<HTMLDivElement | null>(null);

	const chronological = [...matchesNewestFirst].reverse();
	const boxesToShow = Array.from({ length: 10 }, (_, index) => chronological[index] ?? null);

	const findScrollContainers = (element: HTMLElement | null): HTMLElement[] => {
		const containers: HTMLElement[] = [];
		let current: HTMLElement | null = element;
		try {
			while (current && typeof document !== "undefined" && current !== document.body) {
				try {
					const style = window.getComputedStyle(current);
					const overflowY = style.overflowY;
					const overflowX = style.overflowX;
					if (overflowY === "auto" || overflowY === "scroll" || overflowX === "auto" || overflowX === "scroll") {
						containers.push(current);
					}
				} catch {
					break;
				}
				current = current.parentElement;
			}
		} catch {
			/* ignore */
		}
		return containers;
	};

	const updateTooltipPosition = (index: number) => {
		const boxRef = boxRefs.current[index];
		if (!boxRef || typeof window === "undefined") {
			setShowTooltip(null);
			setTooltipPosition(null);
			return;
		}
		try {
			const rect = boxRef.getBoundingClientRect();
			const viewportHeight = window.innerHeight || 0;
			const viewportWidth = window.innerWidth || 0;
			const scrollY = window.scrollY || 0;
			const scrollX = window.scrollX || 0;
			if (rect.bottom < 0 || rect.top > viewportHeight || rect.right < 0 || rect.left > viewportWidth) {
				setShowTooltip(null);
				setTooltipPosition(null);
				return;
			}
			let tooltipHeight = 120;
			const tooltipWidth = 280;
			if (tooltipRef.current) {
				try {
					const tooltipRect = tooltipRef.current.getBoundingClientRect();
					tooltipHeight = tooltipRect.height || 120;
				} catch {
					/* not measured yet */
				}
			}
			const spaceBelow = viewportHeight - rect.bottom;
			const spaceAbove = rect.top;
			const margin = 10;
			const arrowHeight = 8;
			const spacing = 8;
			let placement: "above" | "below" = "below";
			let top: number;
			const neededSpaceBelow = tooltipHeight + arrowHeight + spacing + margin;
			const neededSpaceAbove = tooltipHeight + arrowHeight + spacing + margin;
			if (spaceBelow < neededSpaceBelow && spaceAbove > neededSpaceAbove) {
				placement = "above";
				top = rect.top + scrollY - tooltipHeight - arrowHeight - spacing;
			} else if (spaceBelow >= neededSpaceBelow) {
				placement = "below";
				top = rect.bottom + scrollY + spacing;
			} else {
				placement = "above";
				top = Math.max(margin, rect.top + scrollY - tooltipHeight - arrowHeight - spacing);
			}
			let left = rect.left + scrollX + rect.width / 2 - tooltipWidth / 2;
			const boxCenter = rect.left + scrollX + rect.width / 2;
			if (left < scrollX + margin) left = scrollX + margin;
			else if (left + tooltipWidth > scrollX + window.innerWidth - margin) {
				left = scrollX + window.innerWidth - tooltipWidth - margin;
			}
			const arrowLeft = Math.max(12, Math.min(tooltipWidth - 12, boxCenter - left));
			setTooltipPosition({ top, left, placement, arrowLeft });
		} catch (e) {
			console.error("Error updating tooltip position:", e);
		}
	};

	useEffect(() => {
		if (showTooltip !== null) {
			const timeoutId = setTimeout(() => updateTooltipPosition(showTooltip), 0);
			return () => clearTimeout(timeoutId);
		}
	}, [showTooltip]);

	useEffect(() => {
		if (showTooltip === null) return;
		const boxRef = boxRefs.current[showTooltip];
		if (!boxRef) return;
		const scrollContainers = findScrollContainers(boxRef);
		const handleScroll = () => updateTooltipPosition(showTooltip);
		window.addEventListener("scroll", handleScroll, true);
		scrollContainers.forEach((c) => c.addEventListener("scroll", handleScroll, true));
		return () => {
			window.removeEventListener("scroll", handleScroll, true);
			scrollContainers.forEach((c) => c.removeEventListener("scroll", handleScroll, true));
		};
	}, [showTooltip]);

	useEffect(() => {
		return () => {
			if (timeoutRef.current) clearTimeout(timeoutRef.current);
		};
	}, []);

	const handleMouseEnter = (index: number) => {
		updateTooltipPosition(index);
		timeoutRef.current = setTimeout(() => setShowTooltip(index), 300);
	};

	const handleMouseLeave = () => {
		if (timeoutRef.current) {
			clearTimeout(timeoutRef.current);
			timeoutRef.current = null;
		}
		setShowTooltip(null);
		setTooltipPosition(null);
	};

	const handleTouchStart = (index: number) => {
		if (timeoutRef.current) {
			clearTimeout(timeoutRef.current);
			timeoutRef.current = null;
		}
		updateTooltipPosition(index);
		timeoutRef.current = setTimeout(() => setShowTooltip(index), 200);
	};

	const handleTouchEnd = () => {
		if (timeoutRef.current) {
			clearTimeout(timeoutRef.current);
			timeoutRef.current = null;
		}
		setShowTooltip(null);
		setTooltipPosition(null);
	};

	const active = showTooltip !== null ? boxesToShow[showTooltip] : null;
	const activeBreakdown = active ? buildMatchRatingBreakdown(toDetail(active)) : null;
	const storedVsComputed =
		active && active.matchRating != null && Math.abs(active.matchRating - (activeBreakdown?.final ?? 0)) > 0.05
			? `Stored rating: ${active.matchRating.toFixed(1)}`
			: null;

	return (
		<Reveal playKey='form-boxes' className='mo-form-boxes mb-3' data-testid='player-recent-form-boxes'>
			<p className='text-white/70 text-xs mb-2'>Recent match scores (last 10, same filters)</p>
			{/* lg+: undo the tablet 70% scale; boxes fill the row up to 56px each with readable scores (P1). */}
			<div className='flex gap-1 w-full md:scale-[0.7] md:origin-top md:max-w-[calc(100%/0.7)] lg:scale-100 lg:max-w-none lg:justify-center lg:gap-1.5'>
				{boxesToShow.map((m, index) => {
					const presentation = ratingBandPresentation(m ? m.displayScore : null);
					return (
						<div
							key={index}
							data-testid={m ? "player-recent-form-box" : "player-recent-form-box-empty"}
							ref={(el) => {
								boxRefs.current[index] = el;
							}}
							className={`mo-form-box flex-1 aspect-square rounded flex items-center justify-center cursor-help relative font-bold text-[10px] sm:text-xs lg:max-w-[56px] ${presentation.className}`}
							style={{ ...presentation.style, ["--i" as string]: index }}
							onMouseEnter={() => m && handleMouseEnter(index)}
							onMouseLeave={handleMouseLeave}
							onTouchStart={() => m && handleTouchStart(index)}
							onTouchEnd={handleTouchEnd}
						>
							{m ? <span>{m.displayScore.toFixed(1)}</span> : null}
						</div>
					);
				})}
			</div>
			{showTooltip !== null && active && tooltipPosition && typeof document !== "undefined" && document.body
				? createPortal(
						<TooltipSurface
							ref={tooltipRef}
							className='fixed z-[9999] w-[280px] text-left pointer-events-none'
							style={{
								top: `${tooltipPosition.top}px`,
								left: `${tooltipPosition.left}px`,
							}}
							data-testid='player-recent-form-tooltip'
						>
							<TooltipArrow
								placement={tooltipPosition.placement === "above" ? "above" : "below"}
								offsetLeft={tooltipPosition.arrowLeft}
							/>
							<div className='mb-1 text-center font-medium text-white/90'>{active.opposition || "Unknown"}</div>
							<div className='mb-1 text-center text-white/80'>{formatDate(active.date)}</div>
							<div className='mb-2 text-center text-white/80'>
								{active.homeOrAway} · {active.compType || "-"} · {active.result} · {withPens(`${active.goalsScored}-${active.goalsConceded}`, { result: active.result, ours: active.goalsScored, theirs: active.goalsConceded, status: active.status })}
							</div>
							<div className='mb-1 font-medium text-dorkinians-yellow/90'>Match rating breakdown</div>
							<ul className='space-y-0.5 font-mono text-white/80'>
								{activeBreakdown?.lines.map((line, i) => (
									<li key={i} className='flex justify-between gap-2'>
										<span className='truncate'>{line.label}</span>
										<span>
											{line.delta >= 0 ? "+" : ""}
											{line.delta.toFixed(1)} → {line.running.toFixed(1)}
										</span>
									</li>
								))}
							</ul>
							{storedVsComputed ? <p className='mt-1 text-white/60'>{storedVsComputed}</p> : null}
						</TooltipSurface>,
						document.body
				  )
				: null}
		</Reveal>
	);
}
