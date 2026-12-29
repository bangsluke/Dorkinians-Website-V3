import { StarManArt } from "@/components/skeletons/Sketches";
import Skeleton, { WarmUpShirt } from "@/components/skeletons/Bone";
import { useMatchday } from "@/lib/motion/preference";
import Image from "next/image";

export default function TOTWPitchSkeleton() {
	const matchday = useMatchday();
	// Using 4-4-2 formation coordinates from formationCoordinateObject
	// Apply same centering offsets as real component: x + 10, y * 0.97 + 15
	const basePositions = [
		{ x: 40, y: 1, isGoalkeeper: true }, // GK - Pos1
		{ x: 5, y: 24 }, // DEF 1 - Pos2
		{ x: 25, y: 24 }, // DEF 2 - Pos3
		{ x: 55, y: 24 }, // DEF 3 - Pos4
		{ x: 75, y: 24 }, // DEF 4 - Pos5
		{ x: 5, y: 47 }, // MID 1 - Pos6
		{ x: 25, y: 47 }, // MID 2 - Pos7
		{ x: 55, y: 47 }, // MID 3 - Pos8
		{ x: 75, y: 47 }, // MID 4 - Pos9
		{ x: 20, y: 71 }, // FWD 1 - Pos10
		{ x: 60, y: 71 }, // FWD 2 - Pos11
	];
	
	// Apply centering offsets to match real component
	const playerPositions = basePositions.map(pos => ({
		...pos,
		x: pos.x + 10,
		y: 1 + (pos.y - 1) * 0.97 + 15,
	}));

	return (
		<div className='w-full'>
			<div className={`${matchday ? "mt-1 mb-5" : "mb-6"} flex flex-row justify-center gap-4 w-full`}>
				<div className='w-1/3 md:w-full md:max-w-[14rem]'>
					<Skeleton height={matchday ? 44 : 32} width="100%" />
				</div>
				<div className='flex-1 md:w-full md:max-w-[18.2rem]'>
					<Skeleton height={matchday ? 44 : 32} width="100%" />
				</div>
			</div>

			{/* Summary Section - Detailed Skeletons */}
			{matchday ? (
				<div className='mb-6 flex h-[236px] flex-nowrap justify-center gap-4 md:gap-20'>
					<div className='flex flex-col items-center justify-center'>
						<Skeleton height={14} width={128} className='mb-4' />
						<Skeleton height={60} width={126} className='mb-3' />
						<Skeleton height={11} width={132} />
					</div>
					<StarManArt />
				</div>
			) : <div className='flex flex-row flex-nowrap gap-8 md:gap-20 mb-6 justify-center'>
				{/* TOTW TOTAL POINTS section */}
				<div className='text-center flex flex-col md:w-auto'>
					<Skeleton height={18} width={136} className="mb-2 mx-auto" />
					<Skeleton height={84} width={96} className="mx-auto" />
					<Skeleton height={14} width={156} className="mt-2 mx-auto" />
				</div>
				{/* STAR MAN section */}
				<div className='flex flex-col items-center flex-shrink-0'>
					<Skeleton height={18} width={76} className="mb-2" />
					<Skeleton circle height={44} width={44} className="mb-2" />
					<Skeleton height={44} width={86} className="mb-1" />
				</div>
			</div>}

			{/* Pitch Visualization - minHeight matches loaded TeamOfTheWeek pitch */}
			<div className='relative w-full mb-4 overflow-hidden' style={{ minHeight: "450px", aspectRatio: "16/9.6" }}>
				{/* Pitch Background */}
				<div className='absolute inset-0 w-full h-[110%]'>
					<Image
						src={matchday ? "/totw-images/TOTWGrass.svg" : "/totw-images/TOTWBackground.svg"}
						alt='Football Pitch'
						fill
						className='object-cover w-full h-full'
						style={{ objectPosition: 'center top' }}
						priority
					/>
				</div>

				{/* Player Markers - Circle (kit) + Rectangle (name box) overlaying */}
				{playerPositions.map((position, index) => (
					<div
						key={index}
						className='absolute z-10'
						style={{
							left: `${position.x}%`,
							top: `${position.y}%`,
							transform: "translate(-50%, -50%)",
						}}
					>
					<div className='relative flex flex-col items-center'>
						{/* Kit circle + name block to mirror loaded player marker proportions */}
						{matchday ? (
							<>
								<WarmUpShirt index={index} />
								<span className='-mt-1 grid h-[38px] w-[62px] content-center justify-items-center gap-1 rounded bg-[#1c8841]'>
									<Skeleton height={11} width={42} />
									<Skeleton height={11} width={14} />
								</span>
							</>
						) : (
							<>
								<Skeleton circle height={36} width={36} className="mb-1" />
								<Skeleton height={34} width={56} />
							</>
						)}
					</div>
					</div>
				))}
			</div>
		</div>
	);
}
