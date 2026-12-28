"use client";

import { Fragment, type CSSProperties, type RefObject } from "react";
import { motion } from "framer-motion";
import RollingNumber from "@/components/motion/RollingNumber";
import { slamAt } from "@/components/motion/TopFive";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";
import {
	formatPlayerSummary,
	formatRank,
	formatStatValue,
	getStatTypeLabel,
	type TopPlayer,
	type TopPlayersStatType,
} from "@/lib/stats/topPlayersUtils";

interface TopPlayersTableProps {
	players: TopPlayer[];
	statType: TopPlayersStatType;
	highlightPlayerName?: string | null;
	getRank?: (player: TopPlayer, index: number) => number;
	showSeparatorBeforeHighlight?: boolean;
	highlightRowRef?: RefObject<HTMLTableRowElement | null>;
	/** Rows slam in last to first, the winner in gold (see components/motion/TopFive.tsx). */
	countdown?: "gold" | "plain";
	/** The highlighted row has just been scrolled to: light it up and say where they came. */
	found?: boolean;
}

function getRowClassName(isHighlighted: boolean, isLastPlayer: boolean): string {
	const borderClass = isLastPlayer ? "" : "border-b border-green-500";
	const highlightClass = isHighlighted ? "ring-2 ring-dorkinians-yellow bg-yellow-400/10" : "";
	return `${borderClass} ${highlightClass}`.trim();
}

function getRowStyle(isHighlighted: boolean): CSSProperties | undefined {
	if (isHighlighted) return undefined;
	return {
		background: "linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05))",
	};
}

export default function TopPlayersTable({
	players,
	statType,
	highlightPlayerName,
	getRank,
	showSeparatorBeforeHighlight = false,
	highlightRowRef,
	countdown,
	found = false,
}: TopPlayersTableProps) {
	const motionOn = useMotionOn();
	const matchday = useMatchday();
	const statLabel = getStatTypeLabel(statType);

	return (
		<div className='overflow-x-auto'>
			<table className='w-full text-white'>
				<thead>
					<tr className='border-b-2 border-dorkinians-yellow'>
						<th className='text-left py-2 px-2 text-xs md:text-sm w-auto'>
							<div className='flex items-center gap-2'>
								<div className='w-14 md:w-16'></div>
								<div>Player Name</div>
							</div>
						</th>
						<th className='text-center py-2 px-2 text-xs md:text-sm w-20 md:w-24'>{statLabel}</th>
					</tr>
				</thead>
				<tbody>
					{players.map((player, index) => {
						const isLastPlayer = index === players.length - 1;
						const isHighlighted = Boolean(highlightPlayerName && player.playerName === highlightPlayerName);
						const rank = getRank ? getRank(player, index) : index + 1;
						const formattedStatValue = formatStatValue(player, statType);
						const summary = formatPlayerSummary(player, statType);
						const golden = countdown === "gold" && index === 0;
						const lit = found && isHighlighted;
						// In a long list, only the rows that start on screen slide in: waiting their turn would leave the rest blank for seconds.
						const slides = motionOn && !countdown && index < 14;
						const shouldShowSeparator = showSeparatorBeforeHighlight && isHighlighted && index > 0;

						const rowVars = countdown ? ({ "--place": index, "--rows": players.length } as CSSProperties) : undefined;

						return (
							<Fragment key={player.playerName}>
								{shouldShowSeparator && (
									<tr aria-hidden='true'>
										<td colSpan={2} className='py-2 px-2 text-center text-white/40 text-sm tracking-widest'>
											···
										</td>
									</tr>
								)}
								<motion.tr
									layout={motionOn ? "position" : false}
									initial={slides ? { opacity: 0, x: -30 } : false}
									animate={{ opacity: 1, x: 0 }}
									transition={motionOn ? { layout: { type: "spring", stiffness: 260, damping: 24, delay: index * 0.05 }, default: { duration: 0.3, delay: index * 0.05 } } : { duration: 0 }}
									ref={isHighlighted ? highlightRowRef : undefined}
									data-me={isHighlighted || undefined}
									data-found={lit || undefined}
									data-place={countdown ? index : undefined}
									className={`${golden ? "mo-first-row rounded" : ""} ${getRowClassName(isHighlighted, isLastPlayer && !shouldShowSeparator)}`.trim()}
									style={golden || lit ? rowVars : { ...rowVars, ...getRowStyle(isHighlighted) }}>
									<td className={`py-2 px-2 align-top ${lit ? "relative" : ""}`} colSpan={2}>
										{lit ? <span className='mo-you'>You, {formatRank(rank)}</span> : null}
										<div className='flex flex-col'>
											<div className='flex items-center gap-2'>
												<div className='text-base md:text-lg font-semibold whitespace-nowrap w-14 md:w-16'>
													{formatRank(rank)}
												</div>
												<div className='text-base md:text-lg font-semibold flex-1'>{player.playerName}</div>
												<div className='text-base md:text-lg font-bold w-20 md:w-24 text-center'>
													{matchday ? <RollingNumber value={formattedStatValue} index={countdown ? (slamAt(index, players.length) + 180) / 45 : undefined} /> : formattedStatValue}
												</div>
											</div>
											<div className='pt-1 pl-16 md:pl-[4.5rem]'>
												<div className='text-[0.7rem] md:text-[0.8rem] text-gray-300 text-left'>{summary}</div>
											</div>
										</div>
									</td>
								</motion.tr>
							</Fragment>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}
