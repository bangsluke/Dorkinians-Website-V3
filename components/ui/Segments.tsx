"use client";

import type { CSSProperties } from "react";

/** Two or three views of the same thing, side by side. The yellow slides over to whichever is chosen. */
export default function Segments<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T; onChange: (value: T) => void; label: string }) {
	return (
		<div className='pk-seg' role='group' aria-label={label} style={{ "--n": options.length, "--at": options.indexOf(value) } as CSSProperties}>
			{options.map((o) => (
				<button key={o} type='button' aria-pressed={o === value} onClick={() => onChange(o)}>
					{o}
				</button>
			))}
		</div>
	);
}
