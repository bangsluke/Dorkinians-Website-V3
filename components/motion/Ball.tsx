/** The matchday ball. `id`-free so it can be repeated anywhere. */
export default function Ball({ size = 20, className }: { size?: number; className?: string }) {
	return (
		<svg width={size} height={size} viewBox='-50 -50 100 100' className={className} aria-hidden='true' style={{ display: "block" }}>
			<BallShape />
		</svg>
	);
}

/** Drawn at radius 48 around 0,0, for use inside another SVG. */
export function BallShape() {
	return (
		<>
			<circle r='48' fill='#fff' stroke='#141414' strokeWidth='3' />
			<path d='M0-20 19-6 12 16-12 16-19-6Z' fill='#141414' />
			<path d='M0-20V-46M19-6 43-15M12 16 27 38M-12 16-27 38M-19-6-43-15' stroke='#141414' strokeWidth='4' />
			<path d='M-15-46 0-37 15-46A48 48 0 0 0-15-46ZM39-28 38-10 47 8A48 48 0 0 0 39-28ZM35 33 19 36 11 47A48 48 0 0 0 35 33ZM-35 33-19 36-11 47A48 48 0 0 1-35 33ZM-39-28-38-10-47 8A48 48 0 0 1-39-28Z' fill='#141414' />
		</>
	);
}
