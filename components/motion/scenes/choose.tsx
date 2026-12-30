"use client";

import { useRef, useState, type ReactNode } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import Reveal from "@/components/motion/Reveal";
import PenOnPaperIcon from "@/components/icons/PenOnPaperIcon";
import Bone from "@/components/skeletons/Bone";
import { Burst, CountUp, Face, step } from "@/components/motion/scenes/shared";
import { fireSparks } from "@/lib/motion/particles";
import { findPlayers } from "@/lib/utils/findPlayers";
import { HEADLINE_LABELS, type HeadlineFigure } from "@/lib/stats/headlineFigures";
import type { PlayerListItem } from "@/lib/utils/playersListCache";

type SearchProps = { value: string; onChange: (value: string) => void; onEnter: () => void; placeholder: string; testId: string };

function NameSearch({ value, onChange, onEnter, placeholder, testId }: SearchProps) {
	return (
		<label className='pk-search'>
			<MagnifyingGlassIcon aria-hidden='true' />
			<input
				data-testid={testId}
				type='text'
				value={value}
				onChange={(e) => onChange(e.target.value)}
				onKeyDown={(e) => {
					if (e.key !== "Enter") return;
					e.preventDefault();
					onEnter();
				}}
				placeholder={placeholder}
				aria-label={placeholder}
				autoComplete='off'
				autoCorrect='off'
				spellCheck={false}
				enterKeyHint='go'
			/>
		</label>
	);
}

/* ---------- Home: faces from the first letter ---------- */

const FACES = 6;

/** Who are you? The players this device has looked at before, until something is typed. */
export function FacePicker({ recent, players, loading, onPick }: { recent: string[]; players: PlayerListItem[]; loading: boolean; onPick: (name: string, from: "picker" | "recent") => void }) {
	const [typed, setTyped] = useState("");
	const searching = typed.trim() !== "";
	const found = searching ? findPlayers(players, typed).map((p) => p.playerName) : recent;
	const shown = found.slice(0, FACES);
	const pick = (name: string): void => onPick(name, searching ? "picker" : "recent");
	const hint = !searching ? (recent.length > 0 ? "Your recent players, until you type." : "One letter is enough to start.") : loading ? "Getting the names..." : found.length === 0 ? "Nobody by that name." : found.length > FACES ? `${FACES} of ${found.length} names. Keep typing.` : "Tap a face to choose them.";
	return (
		<div className='pk-choose' data-testid='face-picker'>
			<h2 className='section-title'>Who are you?</h2>
			<NameSearch value={typed} onChange={setTyped} onEnter={() => shown[0] && pick(shown[0])} placeholder='Start typing a name' testId='player-selection-input' />
			<Reveal playKey='faces' length={1100} className='pk-faces' data-typed={searching || undefined}>
				{searching && loading
					? [0, 1, 2].map((i) => (
							<span key={i} className='pk-face'>
								<Bone circle height={72} width={72} />
								<Bone height={13} width={64} />
							</span>
						))
					: shown.map((name, i) => (
							<button key={name} type='button' className='pk-face' style={step(i)} data-testid='player-selection-option' onClick={() => pick(name)}>
								<Face name={name} size={72} zoom={false} />
								<b>{name}</b>
							</button>
						))}
			</Reveal>
			<p className='pk-hint' role='status'>
				{hint}
			</p>
		</div>
	);
}

/* ---------- Home: welcome back ---------- */

/** Someone who has been before is already chosen: carry on with one tap, or change player with another. */
export function WelcomeBack({ name, figures, onStats, onAsk, onChange, children }: { name: string; figures: HeadlineFigure[] | null; onStats: () => void; onAsk: () => void; onChange: () => void; children?: ReactNode }) {
	const shown = figures ?? HEADLINE_LABELS.map((label) => ({ label, value: null, after: undefined }));
	return (
		<Reveal playKey='welcome' length={1900} className='pk-back' data-testid='welcome-back'>
			<span className='pk-back-face'>
				<Face name={name} size={128} />
				<Burst at={420} count={30} speed={380} />
			</span>
			<p className='pk-back-hello'>Welcome back</p>
			<h2>{name}</h2>
			<dl>
				{shown.map(({ label, value, after }, i) => (
					<div key={label}>
						<dt>{label}</dt>
						<dd>
							{value == null ? (
								<Bone height={i < 3 ? 26 : 20} width={44} />
							) : (
								<>
									<CountUp value={value} at={500} length={800} />
									{after}
								</>
							)}
						</dd>
					</div>
				))}
			</dl>
			<div className='pk-back-go'>
				<button type='button' className='pk-yes' data-testid='welcome-stats' onClick={onStats}>
					See my stats
				</button>
				<button type='button' className='pk-also' data-testid='welcome-ask' onClick={onAsk}>
					Ask a question
				</button>
				<button type='button' className='pk-link' data-testid='home-edit-player-button' onClick={onChange}>
					Not {name.split(" ")[0]}? Change player
				</button>
			</div>
			{children}
		</Reveal>
	);
}

/* ---------- Player Comparison: two sides, one of them empty ---------- */

export type FinalScoreLine = { first: number; second: number; level: number };
type VersusProps = {
	first: string;
	second: string | null;
	players: PlayerListItem[];
	loading: boolean;
	/** Names to offer before anything is typed. */
	recent?: string[];
	/** Stats won by each, once they are known. */
	score: FinalScoreLine | null;
	onFirst: () => void;
	onSecond: (name: string | null) => void;
};

/** You are on the left. The empty side opens the list of names, and whoever is picked steps in opposite, with the final score between you. */
export function Versus({ first, second, players, loading, recent = [], score, onFirst, onSecond }: VersusProps) {
	const [open, setOpen] = useState(false);
	const [typed, setTyped] = useState("");
	const v = useRef<HTMLElement>(null);
	const listed = open || !second;
	const others = players.filter((p) => p.playerName && p.playerName !== first && p.playerName !== second);
	const searching = typed.trim() !== "";
	const found = searching ? findPlayers(others, typed) : recent.flatMap((name) => others.find((p) => p.playerName === name) ?? []);
	const teamOf = (name: string | null): string => players.find((p) => p.playerName === name)?.mostPlayedForTeam ?? "";
	const choose = (name: string | null): void => {
		setOpen(false);
		setTyped("");
		onSecond(name);
	};
	return (
		<div className='pk-versus' data-testid='versus'>
			<div className='pk-sides'>
				<button key={`1-${second}`} type='button' className={second ? "mo-tape-left" : undefined} onClick={onFirst} aria-label={`${first}. Change player`}>
					<Face name={first} size={88} ring='#1c8841' zoom={false} />
					<b>
						{first} <PenOnPaperIcon className='pk-pen' />
					</b>
					<small>{teamOf(first)}</small>
				</button>
				{second && score ? (
					<Reveal playKey={`score:${first}:${second}`} length={1900} className='pk-score' data-testid='final-score'>
						<strong aria-label={`${first} ${score.first}, ${second} ${score.second}`}>
							<span>
								<CountUp value={score.first} at={350} length={900} />
								{score.first > score.second ? <Burst at={1250} count={40} speed={420} /> : null}
							</span>
							<i>-</i>
							<span>
								<CountUp value={score.second} at={350} length={900} />
								{score.second > score.first ? <Burst at={1250} count={40} speed={420} /> : null}
							</span>
						</strong>
						<small>Stats won</small>
					</Reveal>
				) : (
					<em ref={v} key={`v-${second}`} className={second ? "mo-tape-vs" : undefined} onAnimationStart={() => fireSparks(v.current, { count: 50, speed: 640 })}>
						v
					</em>
				)}
				<button key={`2-${second}`} type='button' className={second ? "mo-tape-right" : undefined} onClick={() => setOpen((o) => !o)} aria-expanded={listed} aria-label={second ? `${second}. Tap to change` : "Choose the second player"} data-testid='versus-second'>
					{second ? <Face name={second} size={88} zoom={false} /> : <span className='pk-hole'>+</span>}
					<b>
						{second ?? "Choose"} {second ? <PenOnPaperIcon className='pk-pen' /> : null}
					</b>
					<small>{second ? teamOf(second) : "an opponent"}</small>
				</button>
			</div>
			{listed ? (
				<div className='pk-list' data-testid='versus-list'>
					<NameSearch value={typed} onChange={setTyped} onEnter={() => found[0] && choose(found[0].playerName)} placeholder='Type any part of a name' testId='versus-search' />
					{searching || found.length > 0 ? (
						loading ? (
							<p className='pk-hint'>Getting the names...</p>
						) : (
							<ul>
								{found.slice(0, 20).map((p, i) => (
									<li key={p.playerName} style={step(Math.min(i, 6))}>
										<button type='button' data-testid='versus-option' onClick={() => choose(p.playerName)}>
											<Face name={p.playerName} size={40} zoom={false} />
											<span>
												<b>{p.playerName}</b>
												<small>{p.mostPlayedForTeam}</small>
											</span>
										</button>
									</li>
								))}
								{found.length === 0 ? <li className='pk-hint'>Nobody by that name.</li> : null}
								{found.length > 20 ? <li className='pk-hint'>{`20 of ${found.length} names. Keep typing.`}</li> : null}
							</ul>
						)
					) : (
						<p className='pk-hint'>One letter is enough to start.</p>
					)}
					{second ? (
						<div className='pk-list-end'>
							<button type='button' className='pk-link' onClick={() => choose(null)}>
								Take {second.split(" ")[0]} out
							</button>
							<button type='button' className='pk-link' onClick={() => setOpen(false)}>
								Close
							</button>
						</div>
					) : null}
				</div>
			) : null}
		</div>
	);
}

/* ---------- Useful Links: big and small tiles ---------- */

/** Line drawings, one for each link. */
const DRAWN: Record<string, { name: string; art: string }> = {
	"main-website": { name: "Club website", art: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" },
	"kit-store": { name: "Club shop", art: "M5 8h14l1 13H4zM8 8a4 4 0 0 1 8 0" },
	"old-website": { name: "Old stats site", art: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3.500 2.500" },
	twitter: { name: "Twitter", art: "M3 18c8 2 15-2 15-10l2-3-4 1c-3-3-7 0-6 3-4 0-6-2-7-4 0 4 1 7 4 8-1 0-2 0-3-1 1 3 2 4 4 4-1 1-3 2-5 2z" },
	instagram: { name: "Instagram", art: "M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M17 7h.1" },
	facebook: { name: "Facebook", art: "M9 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M2 21c0-9 14-9 14 0M16 5a4 4 0 0 1 0 7M18 14c3 1 4 4 4 7" },
	documentation: { name: "Help", art: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9 9.500c0-4 6-4 6 0 0 2.500-3 2.500-3 4.500M12 17v.1" },
	"the-fa": { name: "The FA", art: "M9 8a6 6 0 1 0 0 12a6 6 0 1 0 0-12M9 8h12v5h-6M14 5V3" },
	"surrey-fa": { name: "Surrey FA", art: "M12 3l8 3c0 8-2 12-8 15-6-3-8-7-8-15z" },
};
export type TileLink = { id: string; title: string; url: string; description: string; category: string };

/** The club website is the biggest, and the rest fit around it. `ball` puts the kick through whichever was tapped. */
export function LinkTiles({ links, kicked, onOpen, ball }: { links: TileLink[]; kicked?: string; onOpen: (link: TileLink) => void; ball: (id: string, inside: ReactNode) => ReactNode }) {
	return (
		<Reveal playKey='link-tiles' length={1300} className='pk-tiles' data-testid='link-tiles'>
			{links.map((link, i) => {
				const drawn = DRAWN[link.id];
				return (
					<a key={link.id} href={link.url} target='_blank' rel='noopener noreferrer' className={kicked === link.id ? "sc-kicked" : undefined} data-size={i === 0 ? "big" : undefined} data-kind={link.category} style={step(i)} onClick={() => onOpen(link)}>
						{ball(
							link.id,
							<div>
								<svg viewBox='0 0 24 24' aria-hidden='true'>
									<path d={drawn?.art ?? "M14 4h6v6M20 4L10 14M18 14v6H4V6h6"} pathLength={100} />
								</svg>
								<h4>{drawn?.name ?? link.title}</h4>
								<p className={i === 0 ? undefined : "sr-only"}>{link.description}</p>
							</div>,
						)}
					</a>
				);
			})}
		</Reveal>
	);
}
