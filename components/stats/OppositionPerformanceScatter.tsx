"use client";

import { ScatterSketch, Sketch } from "@/components/skeletons/Sketches";
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useState } from "react";
import { motion } from "framer-motion";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import { step } from "@/components/motion/scenes/shared";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";
import { bestOpposition } from "@/lib/motion/statFocus";
import { ScatterChartSkeleton } from "@/components/skeletons";
import { TooltipSurface } from "@/components/ui/Tooltip";

interface OppositionPerformanceData {
	name: string;
	goalsPerApp: number;
	assistsPerApp: number;
	appearances: number;
	goals: number;
	assists: number;
}

interface OppositionPerformanceScatterProps {
	data: OppositionPerformanceData[];
	isLoading?: boolean;
}

type BurstDotProps = { cx?: number; cy?: number; index?: number; count: number; dimmed?: boolean; best?: boolean; xAxis?: { x: number; width: number }; yAxis?: { y: number; height: number } };

/** A bubble that bursts out from the middle of the chart to its place. */
function BurstDot({ cx = 0, cy = 0, index = 0, count, dimmed, best, xAxis, yAxis }: BurstDotProps) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const [settled] = useState(() => state === "done");
	const middle = { x: xAxis ? xAxis.x + xAxis.width / 2 - cx : 0, y: yAxis ? yAxis.y + yAxis.height / 2 - cy : 0, scale: 0 };
	const waiting = motionOn && (state === "armed" || state === "idle");
	return (
		<motion.g
			initial={motionOn && !settled ? middle : false}
			animate={waiting ? middle : { x: 0, y: 0, scale: 1 }}
			whileTap={motionOn ? { scale: 1.5 } : undefined}
			transition={motionOn ? { type: "spring", stiffness: 130, damping: 13, delay: (index / Math.max(count, 1)) * 0.6 } : { duration: 0 }}>
			{best ? <circle className='sc-opp-ring' cx={cx} cy={cy} r={18} /> : null}
			<circle className={dimmed ? "sc-opp-dim" : best ? "sc-opp-best" : undefined} cx={cx} cy={cy} r={best ? 13 : 10} fill='#f9ed32' opacity={0.9} stroke={best ? "#fff" : "rgba(15, 15, 15, 0.45)"} strokeWidth={best ? 2.5 : 1} />
		</motion.g>
	);
}

/** What makes the best opposition the best, laid over the emptier half of the chart until the chart is clicked. */
function BestCard({ best, low, again, onClear }: { best: OppositionPerformanceData; low: boolean; again: boolean; onClear: () => void }) {
	const facts = [
		["Games", best.appearances],
		["Goals", best.goals],
		["Assists", best.assists],
		["A game", ((best.goals + best.assists) / best.appearances).toFixed(1)],
	];
	return (
		<div className={`sc-opp-card ${low ? "sc-opp-card-low" : ""} ${again ? "sc-opp-card-again" : ""}`} data-testid='best-opposition'>
			<small>Best opposition</small>
			<h4>{best.name}</h4>
			<dl>
				{facts.map(([label, value], i) => (
					<div key={label} style={step(i)}>
						<dd>{value}</dd>
						<dt>{label}</dt>
					</div>
				))}
			</dl>
			{/* A click anywhere on the chart closes this; the button is for keyboards and screen readers. */}
			<button type='button' className='sr-only' onClick={onClear} data-testid='best-opposition-clear'>
				Close best opposition
			</button>
		</div>
	);
}

// Custom tooltip for scatter plot
const scatterTooltip = ({ active, payload }: any) => {
	if (active && payload && payload.length) {
		const data = payload[0].payload as OppositionPerformanceData;
		return (
			<TooltipSurface>
				<p className='mb-1 font-medium text-white/90'>{data.name}</p>
				<p className='text-white/80'>
					<span className='font-medium text-white/60'>Goals/App:</span> {data.goalsPerApp.toFixed(1)}
				</p>
				<p className='text-white/80'>
					<span className='font-medium text-white/60'>Assists/App:</span> {data.assistsPerApp.toFixed(1)}
				</p>
				<p className='text-white/80'>
					<span className='font-medium text-white/60'>Total Goals:</span> {data.goals}
				</p>
				<p className='text-white/80'>
					<span className='font-medium text-white/60'>Total Assists:</span> {data.assists}
				</p>
				<p className='text-white/80'>
					<span className='font-medium text-white/60'>Appearances:</span> {data.appearances}
				</p>
			</TooltipSurface>
		);
	}
	return null;
};

export default function OppositionPerformanceScatter({ data, isLoading }: OppositionPerformanceScatterProps) {
	const matchday = useMatchday();
	// Which player's best opposition has been cleared, so another player's shows again.
	const [cleared, setCleared] = useState<string | null>(null);
	const [again, setAgain] = useState(false);
	if (isLoading) {
		return (
			<Sketch as={<ScatterSketch />} old={<ScatterChartSkeleton />} />
		);
	}

	if (!data || data.length === 0) {
		return null;
	}

	// Transform data for ScatterChart (needs x and y properties)
	const scatterData = data.map((item) => ({
		...item,
		x: item.goalsPerApp,
		y: item.assistsPerApp,
	}));

	const best = matchday ? bestOpposition(scatterData) : null;
	const bestKey = best ? `${best.name}:${best.appearances}:${best.goals}:${best.assists}` : null;
	const showBest = best != null && cleared !== bestKey;
	// Drawn last, so it sits on top of any it shares a spot with.
	if (best) scatterData.push(...scatterData.splice(scatterData.indexOf(best), 1));
	const assistRates = data.map((d) => d.assistsPerApp);
	const lowest = Math.min(...assistRates);
	const bestIsHigh = best != null && best.assistsPerApp - lowest > (Math.max(...assistRates) - lowest) / 2;

	return (
		<div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 md:p-6">
			<div className='mb-4 flex min-h-7 items-center justify-between gap-3'>
				<h3 className="section-title text-white font-semibold text-sm md:text-base">Opposition Performance</h3>
				{best && !showBest ? (
					<button
						type='button'
						className='house-btn shrink-0 text-xs font-medium text-dorkinians-yellow underline decoration-dorkinians-yellow/50 underline-offset-2 hover:text-white'
						onClick={() => {
							setAgain(true);
							setCleared(null);
						}}
						data-testid='best-opposition-show'>
						Show the best
					</button>
				) : null}
			</div>
			{/* Desktop (lg+): a little shorter so the two-column layout is not dominated by this card (P2). */}
			<Reveal playKey='opposition-scatter' length={3400} className='chart-container relative h-[320px] lg:h-[280px]' style={{ touchAction: 'pan-y' }} onClick={() => setCleared(bestKey)}>
				<ResponsiveContainer width='100%' height='100%'>
					<ScatterChart
						margin={{ top: matchday ? 26 : 10, right: 20, bottom: 20, left: 0 }}
					>
						<CartesianGrid strokeDasharray='3 3' stroke='rgba(255, 255, 255, 0.1)' />
						<XAxis
							type="number"
							dataKey="x"
							name="Goals/App"
							label={{ value: 'Goals per Appearance', position: 'insideBottom', offset: -5, style: { textAnchor: 'middle', fill: '#fff', fontSize: 12 } }}
							stroke='#fff'
							fontSize={12}
							domain={['dataMin', 'auto']}
						/>
						<YAxis
							type="number"
							dataKey="y"
							name="Assists/App"
							label={{ value: 'Assists per Appearance', angle: -90, position: 'left', offset: -5, style: { textAnchor: 'middle', fill: '#fff', fontSize: 12 } }}
							stroke='#fff'
							fontSize={12}
							domain={['dataMin', 'auto']}
							width={55}
						/>
						<Tooltip content={scatterTooltip} cursor={{ strokeDasharray: '3 3' }} />
						<Scatter
							name="Opposition"
							data={scatterData}
							fill='#f9ed32'
							opacity={0.9}
							{...(matchday ? { isAnimationActive: false } : {})}
							shape={(props: any) => {
								const { cx, cy } = props;
								if (matchday) return <BurstDot {...props} count={scatterData.length} best={showBest && props.name === best.name} dimmed={showBest && props.name !== best.name} />;
								return (
									<circle
										cx={cx}
										cy={cy}
										r={10}
										fill='#f9ed32'
										opacity={0.9}
										stroke='rgba(249, 237, 50, 0.5)'
										strokeWidth={1}
									/>
								);
							}}
						/>
					</ScatterChart>
				</ResponsiveContainer>
				{showBest ? <BestCard best={best} low={bestIsHigh} again={again} onClear={() => setCleared(bestKey)} /> : null}
			</Reveal>
		</div>
	);
}
