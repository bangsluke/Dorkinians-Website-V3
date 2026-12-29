import Ball from "@/components/motion/Ball";

const FILES: Record<string, string> = { Apps: "Appearance", Assists: "Assists", MoMs: "MoM" };

/** The picture for a stat: a ball for goals, a boot for assists, a trophy for man of the match, a shirt for games. */
export default function StatMark({ stat, size, light = false }: { stat: string; size: number; light?: boolean }) {
	const file = FILES[stat];
	if (!file) return <Ball size={size} />;
	// eslint-disable-next-line @next/next/no-img-element -- small static icon
	return <img src={`/stat-icons/${file}-Icon.svg`} alt='' width={size} height={size} className={light ? "brightness-0 invert" : undefined} />;
}
