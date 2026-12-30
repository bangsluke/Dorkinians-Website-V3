"use client";

import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Bone, { BlankMedal } from "@/components/skeletons/Bone";
import * as art from "@/lib/motion/chalkArt";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";
import { chalkUp } from "@/lib/motion/rubOut";
import { cn } from "@/lib/utils/cn";

/**
 * Loading pages for devices with the new look: each graphic's own outline, drawn in chalk where it is about to appear.
 * Older devices still get the grey blocks that match the graphics they have.
 */
const vars = (v: Record<string, string | number>): CSSProperties => v as CSSProperties;
const times = <T,>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

/** An outline in chalk. `h` is its height on a phone and `md` on anything wider; `wide` ones stretch to fill the card. */
export function Art({ d, h, md = h, w = 336, wide = false, className, style }: { d: string; h: number; md?: number; w?: number; wide?: boolean; className?: string; style?: CSSProperties }) {
	const ref = useRef<HTMLSpanElement>(null);
	const late = [...useId()].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 400, 0);
	useLayoutEffect(() => {
		if (ref.current) return chalkUp(ref.current);
	}, []);
	return (
		<span ref={ref} className={cn("block", className)} aria-hidden='true'>
			<span className='chalk chalk-art' style={{ ...vars({ "--h": `${h}px`, "--md": `${md}px`, "--late": `${late}ms` }), ...style }}>
				<svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio={wide ? "none" : "xMidYMin meet"}>
					<path d={d} />
					<path d={d} />
				</svg>
			</span>
		</span>
	);
}

/** A card with its real heading: only what has to be fetched is in chalk. */
function Card({ title, select = false, switcher = 0, top = false, gap = "mb-2", pad = "p-2 md:p-4", children }: { title: string; select?: boolean; /** How wide its switch is. One that doesn't fit beside the title drops under it, as the real one does. */ switcher?: number; pad?: string; /** Starts the second column on wide screens, as it does once loaded. */ top?: boolean; gap?: string; children: ReactNode }) {
	return (
		<div className={cn("mb-4 rounded-lg bg-white/10 backdrop-blur-sm md:break-inside-avoid", pad, top ? "md:break-before-column" : "")}>
			<div className={cn("flex items-center justify-between gap-2", select || switcher ? "min-h-[44px]" : "", switcher ? "flex-wrap" : "", switcher > 200 ? "[&>h3]:basis-full md:[&>h3]:basis-auto" : "", gap)}>
				<h3 className='section-title text-sm font-semibold text-white md:text-base'>{title}</h3>
				{select ? <Bone height={44} className='w-[152px] md:w-[213px]' style={{ width: undefined }} /> : switcher ? <Bone height={44} width={switcher} /> : null}
			</div>
			{children}
		</div>
	);
}

/** Headline boxes: a round icon, a label, a number and its underline. */
function Tiles({ count, cols = "md:grid-cols-3" }: { count: number; cols?: string }) {
	return (
		<div className={cn("fill-row grid grid-cols-2 gap-2 md:gap-4", cols)}>
			{times(count, (i) => (
				<div key={i} className={cn("flex items-center gap-3 rounded-lg bg-white/5 p-2 md:p-3", count === 8 && (i === 4 || i === 5) ? "h-[91px]" : "h-[71px]", count === 8 ? "md:h-[91px]" : i > 2 && cols === "md:grid-cols-3" && count === 6 ? "md:h-[100px]" : "md:h-[75px]")}>
					<Bone circle height={34} width={34} className='shrink-0' />
					<div className='min-w-0 flex-1'>
						<Bone height={13} width='58%' className='mb-2.5' />
						<Bone height={18} width='42%' />
					</div>
				</div>
			))}
		</div>
	);
}

/** Small boxes with a label over a number. */
function Pairs({ count, h = 61, middle = false, tall = false }: { count: number; h?: number; middle?: boolean; /** Its second row has a label on two lines on a phone. */ tall?: boolean }) {
	return (
		<div className='fill-row mt-3 grid grid-cols-2 gap-2'>
			{times(count, (i) => (
				<div key={i} className={cn("flex flex-col justify-center rounded-lg bg-white/5 px-3", middle ? "items-center" : "", tall && (i === 2 || i === 3) ? "h-[77px] md:h-[61px]" : "")} style={{ height: tall && (i === 2 || i === 3) ? undefined : h }}>
					<Bone height={11} width={82} className='mb-2' />
					<Bone height={17} width={48} />
				</div>
			))}
		</div>
	);
}

function Rows({ count, h, children }: { count: number; h: number; children: ReactNode }) {
	return (
		<>
			{times(count, (i) => (
				<div key={i} className='flex items-center justify-between gap-3 border-b border-white/15' style={{ height: h }}>
					{children}
				</div>
			))}
		</>
	);
}

/* ---------- Stats: single graphics ---------- */

export const BarsArt = ({ md = 240 }: { md?: number }) => <Art d={art.bars(art.SEASON_BARS)} h={240} md={md} wide />;
export const TeamBarsArt = ({ md = 240 }: { md?: number }) => <Art d={art.bars(art.TEAM_BARS)} h={240} md={md} wide />;
export const FormArt = () => <Art d={art.formChart()} h={265} md={239} wide />;
export const RingArt = () => <Art d={art.resultsRing()} h={243} md={240} />;
export const RadarArt = () => <Art d={art.radar()} h={300} />;
export const PositionsArt = () => <Art d={art.positions()} h={358} wide />;
export const StreamArt = () => <Art d={art.distribution()} h={320} wide />;
export const ScatterArt = () => <Art d={art.scatter()} h={320} md={275} wide />;

const Trend = () => <Bone height={14} width={92} className='mx-auto mb-2' />;
const FormBoxes = () => (
	<div className='mb-1 flex gap-1'>
		{times(10, (i) => (
			<Bone key={i} className='h-[30px] md:h-[44px]' containerClassName='flex-1' />
		))}
	</div>
);

export function FormSketch() {
	return (
		<>
			<Bone height={13} width={226} className='mb-3 mt-1' />
			<FormBoxes />
			<FormArt />
			<div className='grid grid-cols-2 gap-2 md:grid-cols-3'>
				{times(3, (i) => (
					<div key={i} className={cn("flex h-[59px] flex-col justify-center rounded-md border border-white/20 px-2.5", i === 2 ? "col-span-2 md:col-span-1" : "")}>
						<Bone height={11} width={72} className='mb-2' />
						<Bone height={15} width={36} />
					</div>
				))}
			</div>
		</>
	);
}
export const FormCardSketch = () => <Card title='Form'><FormSketch /></Card>;
export const SeasonalSketch = ({ md = 244 }: { md?: number }) => (
	<Card title='Seasonal Performance' select>
		<Trend />
		<BarsArt md={md} />
	</Card>
);
export const GameSplitSketch = () => <Card title='Game Details' gap='mb-4'><Art d={art.gameSplit()} h={423} md={412} wide /></Card>;
export const ClubGamesSketch = () => <Card title='Game Details' gap='mb-4'><Art d={art.homeAwayPitch()} h={405} md={385} wide /></Card>;
export const FantasySketch = () => <Card title='Fantasy Points' gap='mb-4'><Art d={art.fantasy()} h={456} md={439} wide /></Card>;
export const ScatterSketch = () => <Card title='Opposition Performance' gap='mb-[18px]' pad='p-4 md:p-6'><ScatterArt /></Card>;
export const HonoursSketch = () => (
	<>
		<Art d={art.honours()} h={332} wide />
		<Bone height={12} width={84} className='mb-4 mt-6' />
		<Art d={art.medals()} h={350} />
		<div className='mt-1 border-t border-white/15 pt-2.5'>
			<Bone height={12} width={270} />
		</div>
	</>
);
export const RecentFormSketch = () => (
	<Card title='Recent Form' gap='mb-1'>
		<Bone height={44} width={122} className='mx-auto mb-2' />
		<FormBoxes />
	</Card>
);
export const TopFiveRows = ({ count = 5, more = true }: { count?: number; /** Leaves room for the button under it. */ more?: boolean }) => (
	<>
		<div className='flex h-[34px] items-center justify-between border-b-2 border-dorkinians-yellow px-2'>
			<Bone height={13} width={84} className='ml-16' />
			<Bone height={13} width={76} />
		</div>
		{times(count, (i) => (
			<div key={i} className={cn("flex h-16 items-start gap-4 border-b border-green-500 px-2 pt-3", more ? "md:h-[59px]" : "md:h-[69px]", i === 0 ? "bg-[#e8c547]/25" : "bg-white/10")}>
				<Bone height={16} width={28} />
				<div className='ml-4 flex-1'>
					<Bone height={16} width={96} className='mb-2' />
					<Bone height={11} width={186} />
				</div>
				<Bone height={16} width={28} className='mr-7' />
			</div>
		))}
		{more ? <Bone height={44} width={94} className='mx-auto mt-2' /> : null}
	</>
);
/** The long list of every player in the pop-up. */
export const RanksSketch = () => (
	<div data-testid='ranks-sketch'>
		<TopFiveRows count={12} more={false} />
	</div>
);
export const TopFiveSketch = () => <Card title='Top 5' select><TopFiveRows /></Card>;
export const StreamSketch = () => <Card title='Player Distribution' top><StreamArt /></Card>;
export const TenureSketch = () => <Card title='Player Tenure'><Art d={art.tenure()} h={320} md={312} wide /></Card>;
export const PairsSketch = () => <Card title='Top Partnerships' switcher={219}><Art d={art.pairs()} h={708} md={714} wide /></Card>;
export function FinishSketch() {
	return (
		<>
			<Art d={art.finishTable()} h={132} wide />
			<div className='mt-2 overflow-hidden rounded-lg bg-white/10'>
				{times(12, (i) => (
					<div key={i} className={cn("flex h-7 items-center gap-2 px-2", i === 0 ? "bg-white/20" : i % 2 ? "bg-gray-800/30" : "")}>
						<Bone height={11} width={110} containerClassName='flex-1' />
						{times(6, (k) => (
							<Bone key={k} height={11} width={14} />
						))}
					</div>
				))}
			</div>
			<Art d={art.finishLine()} h={372} md={466} wide className='mt-8' />
		</>
	);
}
export const PeopleSketch = () => (
	<Card title='Unique Player Stats'>
		<Bone height={15} width={194} className='mb-3' />
		<Art d={art.people()} h={628} md={727} wide />
	</Card>
);
const RecordingsSketch = ({ title, count = 5, all = false, seasons = 0 }: { title: string; count?: number; /** Season buttons above the list. */ seasons?: number; /** A long list has a button under it to see the rest. */ all?: boolean }) => (
	<div className='mb-4 rounded-lg bg-white/10 p-2 backdrop-blur-sm md:break-inside-avoid md:p-4'>
		<div className='mb-2 flex items-center gap-2'>
			{/* eslint-disable-next-line @next/next/no-img-element -- static brand SVG from public */}
			<img src='/icons/veo.svg' alt='' className='h-5 w-auto shrink-0 opacity-90 brightness-0 invert md:h-6' />
			<h3 className='section-title text-sm font-semibold text-white md:text-base'>{title}</h3>
		</div>
		<Bone height={13} className='mb-1 md:mb-3' />
		<Bone height={13} width='45%' className='mb-3' containerClassName='md:hidden' />
		{seasons ? (
			<div className='mb-3 flex flex-wrap gap-1.5'>
				{times(seasons, (i) => (
					<Bone key={i} height={44} width={i ? 94 : 58} />
				))}
			</div>
		) : null}
		<div className='h-[29px] bg-white/5' />
		<Rows count={count} h={46}>
			<Bone height={12} width={52} />
			<Bone height={18} width={38} />
			<Bone height={12} width={84} containerClassName='flex-1' />
			<Bone height={12} width={38} />
			<Bone height={32} width={58} />
		</Rows>
		{all ? <Bone height={44} width={114} className='mx-auto mt-2' /> : null}
	</div>
);
const RunsSketch = ({ title }: { title: string }) => (
	<Card title={title}>
		{["Longest Active Streaks", "Longest All Time Streaks"].map((name) => (
			<div key={name}>
				<h4 className='sub-title mb-4 mt-1 text-xs font-medium text-white/85 md:text-sm'>{name}</h4>
				<Art d={art.streakRuns()} h={494} md={273} wide />
			</div>
		))}
	</Card>
);

/* ---------- Stats: whole pages, in the order they load ---------- */

function Masonry({ children }: { children: ReactNode }) {
	return (
		<div className='min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-4 md:px-4'>
			<div className='player-stats-masonry'>{children}</div>
		</div>
	);
}

/** All Games: a line of bars for each season, then the button. */
export const SeasonStripsSketch = ({ rows = 5 }: { rows?: number }) => (
	<div data-testid='season-strips-sketch'>
		<Bone height={14} width={250} className='mb-[18px] mt-1' />
		<div className='space-y-2'>
			{times(rows, (i) => (
				<div key={i} className='rounded-lg bg-black/20 px-2.5 pb-2.5 pt-2'>
					<div className='flex h-[22px] items-center justify-between'>
						<Bone height={14} width={120} />
						<Bone height={14} width={96} />
					</div>
					<Art d={art.gameBars(i)} w={220} h={44} wide className='mt-0.5' />
				</div>
			))}
		</div>
		<Bone height={44} width='100%' className='mt-3' />
	</div>
);

export function PlayerStatsSketch() {
	return (
		<Masonry>
			<div className='player-stats-kpi-form-group md:break-inside-avoid'>
				<Card title='Key Performance Stats' switcher={136} gap='mb-3'><Tiles count={9} /></Card>
				<FormCardSketch />
			</div>
			<SeasonalSketch />
			<Card title='Team Performance' select><TeamBarsArt /></Card>
			<Card title='Positional Stats'>
				<Art d={art.pitchMap()} h={413} md={384} />
				<div className='mt-4'>
					<Rows count={5} h={37}>
						<Bone height={14} width={46} />
						<Bone height={14} width={34} />
						<Bone height={14} width={54} />
						<Bone height={14} width={40} />
					</Rows>
				</div>
			</Card>
			<Card title='Match Results'>
				<Bone height={14} width={134} className='mx-auto mb-3.5' />
				<RingArt />
			</Card>
			<Card title='Starting impact' gap='mb-3'><Art d={art.subsBoard()} h={311} /></Card>
			<GameSplitSketch />
			<Card title='Monthly Performance' select><BarsArt md={240} /></Card>
			<Card title='Partnerships' switcher={219}><Art d={art.partnerFan()} h={465} md={435} wide /></Card>
			<Card title='Impact'><Art d={art.impactBars()} h={337} /></Card>
			<Card title='Defensive Record' gap='mb-3'>
				<Art d={art.cleanSheetGoal()} h={218} md={306} wide />
				<Pairs count={5} tall />
			</Card>
			<Card title='Distance Travelled' top><Art d={art.ukRoute()} h={376} md={380} /></Card>
			<ScatterSketch />
			<FantasySketch />
			<Card title='Card Stats'><Art d={art.cards()} h={259} md={247} wide /></Card>
			<Card title='Penalty Stats' gap='mb-3'><Art d={art.penaltyGoal()} h={460} md={503} /></Card>
			<Card title='Minutes per Stats' gap='mb-3'>
				<Art d={art.stopwatch()} h={244} md={252} />
				<Pairs count={5} middle />
			</Card>
			<RecordingsSketch title='Player Recordings' count={10} all />
			<Card title='All Games' gap='mb-3'><SeasonStripsSketch /></Card>
			<Card title='Streaks'>
				<div className='fill-row grid grid-cols-2 gap-2 md:grid-cols-4'>
					{times(11, (i) => (
						<div key={i} className='rounded-lg bg-white/5'>
							<Art d={art.flame()} w={164} h={143} md={171} />
						</div>
					))}
				</div>
			</Card>
			<Card title='Captaincies, Awards and Achievements' gap='mb-4'><HonoursSketch /></Card>
		</Masonry>
	);
}

const resultsCard = (
	<Card title='Match Results'>
		<Bone height={14} width={134} className='mx-auto mb-5' />
		<Art d={art.resultsRing()} h={253} md={243} />
	</Card>
);

export function TeamStatsSketch() {
	return (
		<Masonry>
			<Card title='Key Performance Stats' gap='mb-3'><Tiles count={6} /></Card>
			<RecentFormSketch />
			<SeasonalSketch md={240} />
			{resultsCard}
			<Card title='Formations Used' gap='mb-4'><Art d={art.formations()} h={315} md={343} wide /></Card>
			<Card title='Goals Scored vs Conceded'><Art d={art.goalsFor()} h={124} md={110} wide /></Card>
			<Card title='Home vs Away Performance'><Art d={art.gauge()} h={130} md={119} /></Card>
			<Card title='Key Team Stats' gap='mb-3'><Tiles count={8} /></Card>
			<TopFiveSketch />
			<PeopleSketch />
			<RecordingsSketch title='Team Recordings' seasons={3} />
			<RunsSketch title='Team Streaks' />
			<Card title='Best Season Finish' gap='mb-4'><FinishSketch /></Card>
		</Masonry>
	);
}

export function TeamCompareSketch() {
	return (
		<Card title='Team Comparison'>
			<div className='flex flex-wrap justify-center gap-2'>
				{times(8, (i) => (
					<Bone key={i} height={44} width={98} className='rounded-full' />
				))}
			</div>
			<Art d={art.radar()} h={296} />
		</Card>
	);
}

export function ClubStatsSketch() {
	return (
		<Masonry>
			<Card title='Key Performance Stats' gap='mb-3'><Tiles count={6} cols='md:grid-cols-2' /></Card>
			<TeamCompareSketch />
			<SeasonalSketch md={240} />
			{resultsCard}
			<ClubGamesSketch />
			<Card title='Goals Scored vs Conceded'><Art d={art.goalsFor()} h={124} md={110} wide /></Card>
			<Card title='Home vs Away Performance'><Art d={art.gauge()} h={130} md={119} /></Card>
			<Card title='Big Club Numbers' gap='mb-3'>
				<div className='grid gap-2 md:grid-cols-2'>
					{times(3, (i) => (
						<div key={i} className='flex h-[93px] items-center gap-3 rounded-lg bg-white/5 p-3 md:h-[114px]'>
							<Bone circle height={34} width={34} />
							<div className='flex-1'>
								<Bone height={14} width={146} className='mb-2' />
								<Bone height={18} width={110} className='mb-2' />
								<Bone height={11} width={116} />
							</div>
						</div>
					))}
				</div>
			</Card>
			<Card title='Other Club Stats' gap='mb-3'><Tiles count={8} /></Card>
			<TopFiveSketch />
			<StreamSketch />
			<TenureSketch />
			<Card title='Stats Distribution' select><PositionsArt /></Card>
			<PairsSketch />
			<PeopleSketch />
			<RecordingsSketch title='Club Recordings' seasons={3} />
			<RunsSketch title='Club Streaks' />
		</Masonry>
	);
}

/** What comes under the two players: which view, then a bar for every stat. */
export function CompareSketch() {
	return (
		<div className='mx-auto w-full' data-testid='compare-sketch'>
			<Bone height={50} className='mx-auto mb-4 max-w-[420px]' />
			{times(6, (i) => (
				<div key={i} className='border-b border-white/10 pb-2.5 pt-2'>
					<Bone height={14} width={i % 2 ? 118 : 92} className='mx-auto mb-2.5' />
					<Bone height={34} />
				</div>
			))}
		</div>
	);
}

/* ---------- Team of the Week and Players of the Month ---------- */

export const StarManArt = () => <Art d={art.starMan()} w={176} h={240} className='w-[176px]' />;

/** A bar for each thing the points came from. */
export const PointsSketch = ({ count = 5 }: { count?: number }) => (
	<div className='grid gap-3' role='status' data-testid='points-sketch'>
		<span className='sr-only'>Loading...</span>
		{times(count, (i) => (
			<div key={i} className='grid gap-1'>
				<div className='flex h-[38px] items-center justify-between'>
					<div className='grid gap-1.5'>
						<Bone height={14} width={i % 2 ? 84 : 122} />
						<Bone height={11} width={i % 2 ? 46 : 150} />
					</div>
					<Bone height={16} width={20} />
				</div>
				<Bone height={9} />
			</div>
		))}
	</div>
);

/** The podium, or for a season gone by its winner on their own, and how the points were made. */
export function PodiumSketch({ champion = false }: { champion?: boolean }) {
	return (
		<>
			{champion ? (
				<div className='mb-4 mt-2.5 grid justify-items-center'>
					<Bone circle height={104} width={104} />
					<Bone height={22} width={150} className='mt-3' />
					<Bone height={14} width={190} className='mt-2.5' />
				</div>
			) : (
				<Art d={art.podium()} w={358} h={318} className='mx-auto mb-1 max-w-[380px]' />
			)}
			<div className='rounded-lg bg-white/10 px-3.5 pb-3.5 pt-3.5'>
				<Bone height={16} width={142} className='mb-2' />
				<Bone height={12} width={178} className='mb-4' />
				<PointsSketch />
			</div>
		</>
	);
}

/* ---------- Club information ---------- */

const Dropdown = ({ w = 224, h = 44 }: { w?: number; h?: number }) => <Bone height={h} width={w} className='mx-auto mb-6' />;
export { Dropdown as DropdownSketch };

export const CaptainsSketch = () => (
	<div className='rounded-xl bg-[#1a7a3a]/40 px-3 py-4' data-testid='captains-sketch'>
		{times(9, (i) => (
			<div key={i} className='mb-3 flex h-[52px] items-center gap-3 last:mb-0 min-[900px]:mb-3.5'>
				<Art d={art.captain()} w={52} h={52} className='w-[52px] shrink-0' />
				<div>
					<Bone height={15} width={i % 2 ? 84 : 100} className='mb-2' />
					<Bone height={12} width={48} />
				</div>
			</div>
		))}
	</div>
);
export const AwardsSketch = () => (
	<>
		<div className='mb-2 flex justify-between'>
			<Bone height={13} width={80} />
			<Bone height={13} width={56} />
		</div>
		<div className='grid gap-2.5 min-[900px]:grid-cols-2'>
			{times(6, (i) => (
				<div key={i} className='flex h-[102px] items-center gap-3 rounded-[9px] border-2 border-white/30 bg-white/10 px-3'>
					<Art d={art.captain()} w={52} h={52} className='w-[74px] shrink-0' style={vars({ "--h": "74px", "--md": "74px" })} />
					<div>
						<Bone height={13} width={92} className='mb-3' />
						<Bone height={20} width={124} />
					</div>
				</div>
			))}
		</div>
	</>
);
export const CabinetSketch = () => (
	<div className='mo-cabinet mb-[14px] flex overflow-hidden'>
		{times(4, (i) => (
			<div key={i} className='mo-shelf flex w-[164px] shrink-0 flex-col items-center p-4 md:w-[196px]'>
				<Art d={art.cup()} w={120} h={120} md={160} className='mb-8 w-[120px] md:w-[160px]' />
				<Bone height={14} width={48} className='mb-1.5' />
				<Bone height={14} width={112} className='mb-1.5' />
				<Bone height={14} width={86} className='mb-1.5' />
				<Bone height={14} width={56} className='mb-3' />
				<Bone height={36} width={112} />
			</div>
		))}
	</div>
);
export const RoadsSketch = () => (
	<div className='space-y-3'>
		{times(3, (i) => (
			<div key={i} className='h-[93px] rounded-lg bg-white/10 px-3 pt-3'>
				<div className='mb-3 flex justify-between'>
					<Bone height={14} width={94} />
					<Bone height={14} width={66} />
				</div>
				<Art d={art.box(0, 1, 336, 14)} h={16} wide className='mb-3' />
				<Bone height={12} width={118} />
			</div>
		))}
	</div>
);
export const RaceSketch = () => (
	<div className='space-y-6'>
		{["Most Badges Earned", "Most Diamond Badges"].map((title) => (
			<div key={title}>
				<h4 className='sub-title mb-3 text-base font-bold text-white md:text-lg'>{title}</h4>
				<div className='space-y-2'>
					{times(5, (i) => (
						<div key={i} className='flex h-[66px] items-center gap-2.5 rounded-[9px] bg-white/[0.09] pl-2 pr-3'>
							<Bone height={16} width={14} className='mx-1' />
							<Art d={art.captain()} w={52} h={52} className='w-11 shrink-0' style={vars({ "--h": "44px", "--md": "44px" })} />
							<Bone height={15} width={92} containerClassName='flex-1' />
							<Bone height={20} width={30} />
						</div>
					))}
				</div>
			</div>
		))}
	</div>
);
export const RecordsSketch = () => (
	<>
		{["Individual Records", "Team Records"].map((title) => (
			<div key={title} className='mb-6'>
				<h4 className='sub-title mb-4 text-base font-bold text-white md:text-lg'>{title}</h4>
				<div className='grid gap-2.5 min-[900px]:grid-cols-2'>
					{times(2, (i) => (
						<div key={i} className='flex h-[99px] items-center justify-between rounded-lg border-2 border-white/30 bg-white/10 px-4'>
							<div>
								<Bone height={14} width={134} className='mb-2.5' />
								<Bone height={17} width={112} className='mb-2.5' />
								<Bone height={12} width={88} />
							</div>
							<Bone height={26} width={48} />
						</div>
					))}
				</div>
			</div>
		))}
	</>
);
export const LeagueTableSketch = () => (
	<div className='w-full' data-testid='league-sketch'>
		<Bone height={20} width={74} className='mb-3 mt-2' />
		<Bone height={14} width={128} className='mx-auto mb-2' />
		<Bone height={14} width={164} className='mx-auto mb-4' />
		<div className='overflow-hidden rounded-lg bg-white/10'>
			{times(12, (i) => (
				<div key={i} className={cn("flex items-center gap-2 border-b border-white/10 px-2", i === 0 ? "h-8 bg-white/20" : "h-[36px]", i === 2 ? "bg-dorkinians-yellow/30" : i % 2 ? "bg-gray-800/30" : "")}>
					<Bone height={12} width={9} />
					<Bone height={13} width={64 + ((i * 17) % 40)} containerClassName='flex-1' />
					{times(8, (k) => (
						<Bone key={k} height={12} width={k > 5 ? 18 : 12} />
					))}
				</div>
			))}
		</div>
		<Bone height={44} width={186} className='mx-auto mt-4' />
	</div>
);
export const LatestResultSketch = () => (
	<div data-testid='latest-result-sketch'>
		<div className='mb-3 flex justify-between'>
			<Bone height={14} width={80} />
			<Bone height={20} width={112} />
		</div>
		<Bone height={64} />
	</div>
);

/* ---------- Pop-ups ---------- */

/** All Games: a folded season on each line, with its average under it. */
export const FoldedSeasonsSketch = () => (
	<div className='space-y-2' data-testid='folded-seasons-sketch'>
		{times(7, (i) => (
			<div key={i} className='flex h-[80px] items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4'>
				<div>
					<Bone height={16} width={176} className='mb-2.5' />
					<Bone height={13} width={104} />
				</div>
				<Bone height={14} width={14} />
			</div>
		))}
	</div>
);
/** Match cards on their way into a list. */
export const GamesSketch = ({ count = 4 }: { count?: number }) => (
	<div className='space-y-3' data-testid='games-sketch'>
		{times(count, (i) => (
			<div key={i} className='rounded-lg border border-white/10 bg-gray-800/50 p-4'>
				<div className='mb-3 flex justify-between'>
					<Bone height={14} width={78} />
					<Bone height={24} width={132} />
				</div>
				<Bone height={16} width={170} className='mb-2.5' />
				<Bone height={16} width={84} />
			</div>
		))}
	</div>
);


export const SquadSketch = () => (
	<div data-testid='squad-sketch'>
	<div className='mo-sorts'>
		{times(3, (i) => (
			<Bone key={i} height={44} width={160} className='min-w-0 flex-1 rounded-full' />
		))}
	</div>
	<div className='sc-squad'>
		{times(16, (i) => (
			<div key={i} className='flex min-h-[168px] flex-col items-center gap-2 rounded-lg border-2 border-white/30 bg-white/5 px-1 pt-2.5'>
				<Art d={art.captain()} w={52} h={52} className='w-[52px]' />
				<Bone height={12} width={48} />
				<Bone height={12} width={36} />
				<Bone height={13} width={52} className='mt-3' />
			</div>
		))}
	</div>
	</div>
);
export const LineupSketch = () => (
	<div className='p-3' data-testid='lineup-sketch'>
		<div className='relative mx-auto h-[330px] max-w-md overflow-hidden rounded-lg bg-[#1a7a3a]/40'>
			{[1, 4, 4, 2].map((count, row) => (
				<div key={row} className='absolute inset-x-0 flex justify-evenly' style={{ top: 12 + row * 80 }}>
					{times(count, (i) => (
						<div key={i} className='flex flex-col items-center'>
							<Art d={art.shirt()} w={58} h={52} className='w-[46px]' style={vars({ "--h": "42px", "--md": "42px" })} />
							<Bone height={11} width={44} />
						</div>
					))}
				</div>
			))}
		</div>
	</div>
);

/* ---------- Profile ---------- */

export function BadgesSketch() {
	return (
		<>
			<Bone height={14} width={196} className='mb-3 mt-1' />
			<div className='mb-3 rounded-xl border border-white/10 bg-black/15 p-3'>
				<div className='mb-2 flex justify-between'>
					<Bone height={14} width={92} />
					<Bone height={14} width={42} />
				</div>
				<Bone height={10} />
			</div>
			<div className='mb-3 h-[106px] rounded-xl border-2 border-[#e8c547]/40 bg-[#e8c547]/10 p-3'>
				<Bone height={12} width={128} className='mb-3' />
				<div className='flex items-center gap-3'>
					<Bone circle height={50} width={50} />
					<div>
						<Bone height={15} width={106} className='mb-2' />
						<Bone height={11} width={120} />
					</div>
				</div>
			</div>
			<div className='rounded-xl border border-white/10 bg-black/15 p-3'>
				<Bone height={14} width={176} className='mb-4' />
				<div className='mo-badges'>
					{times(10, (i) => (
						<div key={i} className='mo-badge'>
							<span className='relative grid h-14 w-14 flex-none place-items-center'>
								<Bone circle height={56} width={56} containerClassName='absolute inset-0' />
								<BlankMedal index={i} />
							</span>
							<span className='flex-1'>
								<Bone height={14} width={i % 2 ? 108 : 136} />
								<Bone height={9} className='my-2' />
								<Bone height={12} width={122} />
							</span>
						</div>
					))}
				</div>
			</div>
		</>
	);
}
export const TicketSketch = () => (
	<div className='rounded-xl border border-[#e8c547]/40 bg-[#e8c547]/5 p-3' data-testid='player-profile-season-wrapped-loading'>
		<Art d={art.ticket()} w={310} h={114} className='mx-auto mb-4 max-w-[400px]' />
		<Bone height={17} width={124} className='mb-3' />
		<Bone height={14} width='92%' className='mb-2' />
		<Bone height={14} width='58%' className='mb-5' />
		<Bone height={14} width={164} className='mx-auto mb-4' />
	</div>
);
export const HeadlineSketch = () => (
	<div className='mt-4 rounded-lg bg-white/10 p-4 backdrop-blur-sm'>
		<h3 className='mb-3 text-sm font-semibold text-white md:text-base'>Headline Stats</h3>
		<div className='grid grid-cols-2 gap-2 md:grid-cols-4'>
			{times(8, (i) => (
				<div key={i} className='h-[69px] md:h-[58px] rounded-md border border-white/10 bg-black/15 px-2 pt-3'>
					<Bone height={11} width={78} className='mb-2.5' />
					<Bone height={17} width={46} />
				</div>
			))}
		</div>
	</div>
);

/** The new drawing on devices with the new look, the old one everywhere else. */
export function Sketch({ as, old }: { as: ReactNode; old: ReactNode }) {
	return <>{useMatchday() ? as : old}</>;
}

/** Seasons down a line, for captaincy and award histories. */
export const TimelineSketch = () => (
	<div className='relative space-y-6 py-2 pl-10' data-testid='timeline-sketch'>
		<Art d={art.line(6, 0, 6, 330)} w={12} h={330} className='absolute left-2 top-2 w-3' />
		{times(5, (i) => (
			<div key={i}>
				<Bone height={13} width={62} className='mb-2' />
				<Bone height={16} width={i % 2 ? 148 : 176} />
			</div>
		))}
	</div>
);

const Heading = ({ children }: { children: ReactNode }) => <h2 className='mb-4 text-center text-xl font-bold text-dorkinians-yellow md:text-2xl'>{children}</h2>;

/** A whole page while its code is still on the way: the same drawing the page itself shows while it waits for its numbers. */
export function PageSketch({ page, dots }: { page: string; dots: number }) {
	const body = PAGES[page];
	if (!body) return null;
	return (
		<div className='flex h-full w-full flex-col' data-testid='page-shell-skeleton'>
			<div className='flex h-[17px] shrink-0 items-end justify-center gap-3 md:hidden'>
				{times(dots, (i) => (
					<i key={i} className='h-[6.4px] w-[6.4px] rounded-full bg-gray-400/40' />
				))}
			</div>
			{body}
		</div>
	);
}

const statsPage = (title: string, above: ReactNode, body: ReactNode): ReactNode => (
	<>
		<div className='shrink-0 p-2 md:p-4'>
			<Heading>{title}</Heading>
			{above}
		</div>
		{body}
	</>
);
const clubPage = (title: string, body: ReactNode): ReactNode => (
	<div className='w-full px-3 pt-2 md:px-4 md:pt-4 lg:px-6'>
		<Heading>{title}</Heading>
		{body}
	</div>
);
const toggle = <Bone height={14} width={136} className='mx-auto mb-3 lg:hidden' />;
const PAGES: Record<string, ReactNode> = {
	"player-stats": statsPage("Player Stats", <><Bone height={120} width={120} className='mx-auto mb-3' />{toggle}</>, <PlayerStatsSketch />),
	"team-stats": statsPage("Team Stats", <><Dropdown w={144} />{toggle}</>, <TeamStatsSketch />),
	"club-stats": statsPage("Club Stats", toggle, <ClubStatsSketch />),
	comparison: statsPage("Player Comparison", null, null),
	"league-information": clubPage("League Information", <><Dropdown w={320} h={44} /><LeagueTableSketch /></>),
	"club-awards": clubPage("Club Captains and Awards", <div className='rounded-lg bg-white/10 p-3'><Dropdown /><CaptainsSketch /></div>),
	"players-of-month": clubPage("Players of the Month", <div className='mx-auto max-w-2xl'><Bone height={50} className='mx-auto mb-3.5 max-w-[420px]' /><Bone height={20} width={150} className='mx-auto mb-5 mt-3.5' /><PodiumSketch /></div>),
};

export const hasPageSketch = (page: string): boolean => page in PAGES;

/** Every team's place through the season. */
export const ProgressSketch = () => (
	<Card title='Season Progress'>
		<Art d={art.progress()} h={300} wide />
	</Card>
);

/** Names on their way into a drop-down or a filter. */
export const ListSketch = ({ count = 5 }: { count?: number }) => (
	<div className='px-3 py-2' role='status' data-testid='list-sketch'>
		<span className='sr-only'>Loading...</span>
		{times(count, (i) => (
			<Bone key={i} height={15} width={96 + ((i * 37) % 60)} className='my-2.5' />
		))}
	</div>
);

/** The ticket a wrapped opens with, or its first slide where nothing moves, while its numbers are fetched. */
export function WrappedSketch({ label }: { label: string }) {
	const opens = useMotionOn();
	return (
		<div role='status' data-testid='wrapped-sketch' className={opens ? "w-[min(340px,88vw)]" : "w-[306px]"}>
			<span className='sr-only'>{label}</span>
			{opens ? <Art d={art.ticket()} w={310} h={138} /> : <Art d={art.wrapped()} w={306} h={424} />}
		</div>
	);
}
