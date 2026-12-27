"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ComponentType } from "react";
import Reveal from "@/components/motion/Reveal";
import { TAG_SPACE, useSpringBars } from "@/components/motion/SpringBar";
import { useMatchday } from "@/lib/motion/preference";

export type TeamBarPoint = { name: string; value: number };

export default function TeamPerformanceChart({
	data,
	tooltipContent,
	tag,
}: {
	data: TeamBarPoint[];
	tooltipContent: ComponentType<any>;
	/** Label over the highest bar. */
	tag?: string;
}) {
	const matchday = useMatchday();
	const springBars = useSpringBars(data, { tag });
	return (
		<Reveal playKey="team-bars" className="chart-container" style={{ touchAction: "pan-y" }}>
			<ResponsiveContainer width="100%" height={240}>
				<BarChart data={data} margin={{ top: matchday ? TAG_SPACE : 5, right: 5, left: -20, bottom: 5 }}>
					<CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.1)" />
					<XAxis dataKey="name" stroke="#fff" fontSize={12} />
					<YAxis stroke="#fff" fontSize={12} domain={[0, "auto"]} allowDecimals={false} />
					<Tooltip content={tooltipContent as any} />
					<Bar
						dataKey="value"
						fill="#22c55e"
						radius={[4, 4, 0, 0]}
						opacity={0.9}
						activeBar={{ fill: "#22c55e", opacity: 1, stroke: "none" }}
						{...springBars}
					/>
				</BarChart>
			</ResponsiveContainer>
		</Reveal>
	);
}
