"use client";

import { useMemo, useRef, type CSSProperties } from "react";
import Image from "next/image";
import Reveal, { useOnReveal, useRevealState } from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { cameraAt, carAt, driven, momentAt, nextLandmark, pathOf, placesAlong, type Curve, type Point } from "@/lib/motion/journey";
import { useMotionOn } from "@/lib/motion/preference";

/** A car in club colours, facing right, about 56 by 28, drawn around 0,0. */
export function CarShape() {
	return (
		<>
			<path d='M-28 7V-1Q-28-6-23-7L-19-7-13-16Q-12-18-9-18H5Q8-18 10-16L17-7 25-5Q29-4 29 0V7Q29 9 27 9H-26Q-28 9-28 7Z' fill='#1c8841' stroke='#0f0f0f' strokeWidth='1.5' strokeLinejoin='round' />
			<path d='M-28 1H29V4H-28Z' fill='#f9ed32' />
			<path d='M-15-7-10-14.5Q-9.5-15-8.5-15H-3V-7ZM0-15H5Q6.500-15 7.500-14L13-7H0Z' fill='#cfe9f7' />
			<path d='M25-3.500H28.500V0H25Z' fill='#fff3a6' />
			<path d='M-28-3H-25.500V0H-28Z' fill='#e24b3b' />
			<circle cx='-16' cy='9' r='5.500' fill='#111' stroke='#ddd' strokeWidth='1.800' />
			<circle cx='17' cy='9' r='5.500' fill='#111' stroke='#ddd' strokeWidth='1.800' />
		</>
	);
}

type DistanceDriveProps = {
	distance: number;
	awayGames: number;
	mapImage: string;
	mapAlt: string;
	comparisonText: string;
	map: keyof typeof ROUTES;
	playKey: string;
};

// In a 100 x 100 box over each map picture, all leaving Dorking: up to the north of Scotland, across to Istanbul, round to Australia.
const ROUTES: Record<"uk" | "europe" | "world", Curve> = {
	uk: [70, 86, 66, 82, 64, 80, 63, 76, 62, 72, 64, 68, 62, 64, 60, 58, 58, 54, 56, 50, 55, 46, 57, 42, 54, 38, 51, 34, 52, 30, 52, 24],
	europe: [24, 64, 26, 68, 29, 70, 33, 69, 39, 67, 43, 64, 48, 68, 53, 71, 56, 73, 59, 77, 61, 81, 63, 83, 66, 85],
	world: [48, 46, 56, 42, 64, 42, 72, 50, 78, 56, 80, 60, 84, 70],
};
const DRIVE_MS = 3600;
const FRAMES = 49;
const STOPS = [0.25, 0.5, 0.75];

/** The map, the road drawn behind the car, and a camera that starts close on the car and pulls back as it arrives. */
function Journey({ mapImage, mapAlt, map }: Pick<DistanceDriveProps, "mapImage" | "mapAlt" | "map">) {
	const motionOn = useMotionOn();
	const state = useRevealState();
	const waiting = motionOn && (state === "armed" || state === "idle");
	const scene = useRef<HTMLDivElement>(null);
	const car = useRef<SVGGElement>(null);
	const road = useRef<SVGPathElement>(null);
	const moving = useRef<Animation[]>([]);
	const curve = ROUTES[map];
	const places = useMemo(() => placesAlong(curve, 201), [curve]);
	const at = (done: number): Point => places[Math.round(done * 200)];
	const carFrame = (done: number): string => carAt(at(done), at(Math.max(0, done - 0.02)), at(Math.min(1, done + 0.02)), 0.18);

	useOnReveal(() => {
		const timing = { duration: DRIVE_MS, fill: "backwards" as const };
		const moments = Array.from({ length: FRAMES }, (_, i) => i / (FRAMES - 1));
		moving.current = [
			scene.current?.animate(moments.map((m) => ({ transform: cameraAt(at(driven(m)), m) })), timing),
			car.current?.animate(moments.map((m) => ({ transform: carFrame(driven(m)) })), timing),
			road.current?.animate(moments.map((m) => ({ strokeDashoffset: 100 - 100 * driven(m) })), timing),
		].filter((a): a is Animation => Boolean(a));
		return () => moving.current.forEach((a) => a.cancel());
	});

	const d = pathOf(curve);
	const [start, end] = [at(0), at(1)];
	return (
		<div className='mo-trip' onClick={() => moving.current.forEach((a) => a.finish())}>
			<div ref={scene} className='mo-trip-scene' style={waiting ? { transform: cameraAt(start, 0) } : undefined}>
				<Image src={mapImage} alt={mapAlt} fill className='object-contain opacity-55 brightness-0 invert' loading='lazy' />
				<svg viewBox='0 0 100 100' className='absolute inset-0 h-full w-full overflow-visible' aria-hidden='true'>
					<path d={d} fill='none' stroke='rgba(10,24,16,.8)' strokeWidth='3' strokeLinecap='round' />
					<path d={d} fill='none' stroke='rgba(255,255,255,.55)' strokeWidth='.5' strokeDasharray='1.6 1.6' />
					<path ref={road} d={d} fill='none' stroke='#f9ed32' strokeWidth='1.5' strokeLinecap='round' pathLength={100} strokeDasharray='100 200' strokeDashoffset={waiting ? 100 : 0} />
					{STOPS.map((done) => (
						<circle key={done} className='mo-trip-stop' cx={at(done).x} cy={at(done).y} r='1.5' fill='#fff' stroke='#1c8841' strokeWidth='.7' style={{ "--at": `${Math.round(momentAt(done) * DRIVE_MS)}ms` } as CSSProperties} />
					))}
					<circle cx={start.x} cy={start.y} r='2' fill='#1c8841' stroke='#fff' strokeWidth='.7' />
					<g className='mo-trip-end' style={{ "--at": `${DRIVE_MS - 260}ms`, transformOrigin: `${end.x}px ${end.y}px` } as CSSProperties}>
						<circle className='mo-trip-pulse' cx={end.x} cy={end.y} r='4' fill='none' stroke='#f9ed32' strokeWidth='.7' style={{ transformOrigin: `${end.x}px ${end.y}px` }} />
						<path d={`M${end.x + 3} ${end.y + 1}v-9`} stroke='#fff' strokeWidth='.8' strokeLinecap='round' />
						<path d={`M${end.x + 3} ${end.y - 8}l6.500 2.100l-6.500 2.100Z`} fill='#f9ed32' stroke='#0f0f0f' strokeWidth='.3' />
					</g>
					<g ref={car} style={{ transform: carFrame(waiting ? 0 : 1) }}>
						<CarShape />
					</g>
				</svg>
			</div>
		</div>
	);
}

/** Drives the miles across the map, then shows what they are on their way to. */
export default function DistanceDrive({ distance, awayGames, mapImage, mapAlt, comparisonText, map, playKey }: DistanceDriveProps) {
	const next = nextLandmark(distance);
	return (
		<Reveal playKey={playKey} length={DRIVE_MS + 1200} className='mx-auto w-full max-w-xl text-white' data-testid='distance-drive'>
			<Journey mapImage={mapImage} mapAlt={mapAlt} map={map} />
			<div className='mt-3 grid grid-cols-2 gap-3 text-center'>
				<div>
					<p className='text-2xl font-bold leading-8 md:text-3xl md:leading-9'>
						<RollingNumber value={distance.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} />
					</p>
					<p className='text-sm text-white/80'>miles travelled</p>
				</div>
				<div>
					<p className='text-2xl font-bold leading-8 md:text-3xl md:leading-9'>
						<RollingNumber value={awayGames.toLocaleString("en-GB")} index={6} />
					</p>
					<p className='text-sm text-white/80'>away games</p>
				</div>
			</div>
			<p className='mt-2 text-center text-sm text-white/90'>{comparisonText}</p>
			{next ? (
				<div className='mt-3'>
					<div className='mo-trip-bar' aria-hidden='true'>
						<i style={{ width: `${Math.max(2, next.share * 100)}%` }} />
					</div>
					<p className='mt-1 flex justify-between gap-3 text-xs text-white/80'>
						<span>Next: {next.name}</span>
						<span>
							{next.toGo.toLocaleString("en-GB")} {next.toGo === 1 ? "mile" : "miles"} to go
						</span>
					</p>
				</div>
			) : null}
		</Reveal>
	);
}
