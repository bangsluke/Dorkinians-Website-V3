"use client";

import { useEffect, useRef, type CSSProperties } from "react";

/** The graphic that has just been shared folds into a paper plane and flies off. Never in the way of a tap. */
export default function SharePlane({ image, ratio, word, onDone }: { image: string; ratio: number; word: string; onDone: () => void }) {
	const done = useRef(onDone);
	useEffect(() => {
		done.current = onDone;
	});
	useEffect(() => {
		const t = setTimeout(() => done.current(), 3700);
		return () => clearTimeout(t);
	}, []);
	const height = 300;
	const width = Math.min(290, height * ratio);
	const half = (side: "left" | "right") => <i className={`sp-half sp-${side}`} style={{ backgroundImage: `url(${image})` }} />;
	return (
		<div className='sp' data-testid='share-plane' style={{ "--w": `${width}px`, "--h": `${width / ratio}px` } as CSSProperties}>
			<div className='sp-stage' aria-hidden='true'>
				<div className='sp-card'>
					{half("left")}
					{half("right")}
				</div>
				<svg className='sp-trail' viewBox='0 0 368 400'>
					<path d='M150 250C230 230 300 130 372 -20' fill='none' stroke='#fff' strokeOpacity='.7' strokeWidth='3' strokeDasharray='2 12' strokeLinecap='round' />
				</svg>
				<svg className='sp-plane' viewBox='0 0 160 130'>
					<path d='M156 6L4 62L58 80Z' fill='#48c95f' />
					<path d='M156 6L58 80L66 124L84 90Z' fill='#125c2b' />
					<path d='M156 6L74 86L122 110Z' fill='#f9ed32' />
				</svg>
			</div>
			<p role='status'>{word}</p>
		</div>
	);
}
