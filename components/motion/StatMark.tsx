import Ball from "@/components/motion/Ball";
import { statIconSrc } from "@/lib/motion/statIcons";

const FILES: Record<string, string> = { Apps: "Appearance-Icon", Assists: "Assists-Icon", MoMs: "MoM-Icon" };

/** The picture for a stat: a ball for goals, a curling pass for assists, a star for man of the match, a shirt for games. Yellow when `light`, black for a yellow background. */
export default function StatMark({ stat, size, light = false }: { stat: string; size: number; light?: boolean }) {
	const file = FILES[stat];
	if (!file) return <Ball size={size} />;
	// eslint-disable-next-line @next/next/no-img-element -- small static icon
	return <img src={statIconSrc(file, true)} alt='' width={size} height={size} className={light ? undefined : "brightness-0"} />;
}
