"use client";

import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useState } from "react";
import { motion } from "framer-motion";
import Reveal, { useRevealState } from "@/components/motion/Reveal";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";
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

type BurstDotProps = { cx?: number; cy?: number; index?: number; count: number; xAxis?: { x: number; width: number }; yAxis?: { y: number; height: number } };

/** A bubble that bursts out from the middle of the chart to its place. */
function BurstDot({ cx = 0, cy = 0, index = 0, count, xAxis, yAxis }: BurstDotProps) {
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
			<circle cx={cx} cy={cy} r={10} fill='#f9ed32' opacity={0.9} stroke='rgba(15, 15, 15, 0.45)' strokeWidth={1} />
		</motion.g>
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
	if (isLoading) {
		return (
			<ScatterChartSkeleton />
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

	return (
		<div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 md:p-6">
			<h3 className="text-white font-semibold text-sm md:text-base mb-4">Opposition Performance</h3>
			{/* Desktop (lg+): a little shorter so the two-column layout is not dominated by this card (P2). */}
			<Reveal playKey='opposition-scatter' className='chart-container h-[320px] lg:h-[280px]' style={{ touchAction: 'pan-y' }}>
				<ResponsiveContainer width='100%' height='100%'>
					<ScatterChart
						margin={{ top: 10, right: 20, bottom: 20, left: 0 }}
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
								if (matchday) return <BurstDot {...props} count={scatterData.length} />;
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
			</Reveal>
		</div>
	);
}
