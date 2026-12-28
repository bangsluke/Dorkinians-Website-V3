"use client";

import { Crest, step } from "@/components/motion/scenes/shared";

/* ---------- Stats menu: a small icon for every section, which draws itself ---------- */

const ICONS = {
	bars: "M4 21V13M10 21V8M16 21V11M22 21V4",
	line: "M3 19 9 12 14 15 23 5",
	shirt: "M9 4C11 6 15 6 17 4L23 7 21 12 19 11V22H7V11L5 12 3 7Z",
	pitch: "M3 5H23V21H3ZM13 5V21M16 13A3 3 0 1 1 16 12.9",
	pie: "M13 4A9 9 0 1 0 22 13H13ZM17 3.5A9 9 0 0 1 22.5 9H17Z",
	bolt: "M15 3 6 15H13L11 23 20 11H13Z",
	list: "M9 6H23M9 13H23M9 20H23M4 6H4.2M4 13H4.2M4 20H4.2",
	calendar: "M4 6H22V22H4ZM4 11H22M9 3V8M17 3V8",
	pair: "M10 13A4 4 0 1 1 10 12.9M24 13A4 4 0 1 1 24 12.9M10 13H16",
	arrows: "M8 21V6M4 10 8 6 12 10M18 5V20M14 16 18 20 22 16",
	shield: "M13 3 22 6V13C22 18 18 21 13 23 8 21 4 18 4 13V6Z",
	road: "M9 4 4 22M17 4 22 22M13 5V8M13 12V15M13 19V22",
	pin: "M13 23C8 16 6 13 6 10A7 7 0 0 1 20 10C20 13 18 16 13 23ZM15.5 10A2.5 2.5 0 1 1 15.5 9.9",
	dots: "M7 19H7.2M10 12H10.2M15 15H15.2M18 7H18.2M21 12H21.2M4 4V22H23",
	star: "M13 3 16 10 23 10.5 17.5 15 19.5 22 13 18 6.5 22 8.5 15 3 10.5 10 10Z",
	goal: "M3 20V6H23V20M17 13A2.5 2.5 0 1 1 17 12.9",
	watch: "M21 14A8 8 0 1 1 21 13.9M13 14V9M11 3H15",
	video: "M3 7H17V19H3ZM17 11 23 8V18L17 15Z",
	flame: "M14 3C15 8 20 10 20 15A7 7 0 0 1 6 15C6 11 9 10 9 6 11 8 12 9 12 11 13 9 14 6 14 3Z",
	cup: "M8 4H18V11A5 5 0 0 1 8 11ZM8 6H4C4 10 6 11 8 11M18 6H22C22 10 20 11 18 11M13 16V21M9 21H17",
	home: "M4 12 13 4 22 12M7 10V21H19V10",
	people: "M12 8A3.5 3.5 0 1 1 12 7.9M3 21C3 15 14 15 14 21M20 9A2.5 2.5 0 1 1 20 8.9M17 15C21 14 23 17 23 20",
	radar: "M13 3 22 9 19 20H7L4 9ZM13 8 17 11 15 16H11L9 11Z",
	scales: "M13 4V21M8 21H18M5 7H21M5 7 2 14H8ZM21 7 18 14H24Z",
} as const;

/** Section id (without its page prefix) to icon. Anything new falls back to bars. */
const SECTION_ICON: Record<string, keyof typeof ICONS> = {
	"form-section": "line",
	"recent-games": "line",
	"seasonal-performance": "line",
	"team-performance": "shirt",
	"positional-stats": "pitch",
	"formation-breakdown": "pitch",
	"match-results": "pie",
	"starting-impact": "bolt",
	"impact-section": "bolt",
	"game-details": "list",
	"all-games": "list",
	"monthly-performance": "calendar",
	"partnerships-section": "pair",
	"top-partnerships": "pair",
	"defensive-record": "shield",
	"distance-travelled": "road",
	"opposition-locations": "pin",
	"opposition-performance": "dots",
	"fantasy-points": "star",
	"penalty-stats": "goal",
	"minutes-per-stats": "watch",
	"player-tenure": "watch",
	"player-recordings": "video",
	recordings: "video",
	"streaks-section": "flame",
	"streak-leaders": "flame",
	"captaincies-awards-and-achievements": "cup",
	"best-season-finish": "cup",
	"goals-scored-conceded": "arrows",
	"home-away-performance": "home",
	"top-players": "people",
	"unique-player-stats": "people",
	"player-distribution": "people",
	"radar-chart": "radar",
	"team-comparison": "radar",
	"full-comparison": "scales",
};

export function SectionIcon({ section, index }: { section: string; index: number }) {
	const icon = SECTION_ICON[section] ?? SECTION_ICON[section.replace(/^(team|club|comparison)-/, "")] ?? "bars";
	return (
		<svg viewBox='0 0 26 26' className='sc-menu-icon' style={step(index)} aria-hidden='true'>
			<path d={ICONS[icon]} pathLength={1} />
		</svg>
	);
}

/* ---------- Feedback: in the post ---------- */

/** The message folds into an envelope and drops into the club post box. */
export function InThePost({ message }: { message: string }) {
	return (
		<div className='sc-post' role='status'>
			<div className='sc-post-words'>
				<b>It&apos;s in the post</b>
				<p>{message}</p>
			</div>
			<div className='sc-post-box' aria-hidden='true'>
				<svg viewBox='0 0 120 76' className='sc-post-letter'>
					<rect width='120' height='76' rx='5' fill='#f4f1e4' />
					<path d='M0 0L60 44L120 0' fill='none' stroke='#9fb0a4' strokeWidth='3' />
				</svg>
				<i className='sc-post-flag' />
				<div className='sc-post-body'>
					<span />
					<Crest size={64} />
				</div>
			</div>
		</div>
	);
}
