import type { CSSProperties } from "react";

/** A player's outline drawing itself, until their photo has arrived. Fills its box. */
export default function PhotoSketch({ className }: { className?: string }) {
	const lines = ["M7 104C8 80 22 74 38 71M93 104C92 80 78 74 62 71", "M38 71C42 80 58 80 62 71M41 60V72M59 60V72", "M50 16C64 16 69 26 68 39C67 53 59 64 50 64C41 64 33 53 32 39C31 26 36 16 50 16Z", "M31 38C28 18 40 11 52 12C66 12 72 22 69 38"];
	return (
		<svg viewBox='0 0 100 100' className={`mo-sketch ${className ?? ""}`} aria-hidden='true'>
			{lines.map((d, i) => (
				<path key={i} d={d} pathLength={1} style={{ "--i": i } as CSSProperties} />
			))}
		</svg>
	);
}
