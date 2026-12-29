"use client";

import { useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import Ball from "@/components/motion/Ball";
import Reveal from "@/components/motion/Reveal";
import Unfold from "@/components/motion/Unfold";
import { gapFor, step } from "@/components/motion/scenes/shared";
import { RESULT_COLOURS, type Outcome } from "@/lib/motion/resultColours";
import { barHeight, STRIP_HEIGHT } from "@/lib/motion/strips";
import type { SeasonOfGames } from "@/lib/stats/seasonGames";

const WORDS: Record<string, string> = { W: "won", D: "drew", L: "lost" };
const colourOf = (result: string): string => RESULT_COLOURS[result as Outcome] ?? "#4c5a51";
const gamesOf = (n: number): string => `${n} ${n === 1 ? "game" : "games"}`;

/** Every season as one line of bars, a bar for every game: taller for a better rating, with a ball over the ones you scored in. Tap a season to open its results. */
export default function SeasonStrips({ seasons, playKey, onAll }: { seasons: SeasonOfGames[]; playKey: string; onAll: () => void }) {
	const [open, setOpen] = useState<string | null>(null);
	const total = seasons.reduce((n, s) => n + s.games.length, 0);
	const most = Math.max(1, ...seasons.map((s) => s.games.length));
	const rows = gapFor(seasons.length, 90, 700);
	return (
		<Reveal playKey={`strips:${playKey}`} length={2400} className='mo-strips' data-testid='season-strips' style={step(0, { "--rows": `${rows}ms`, "--gap": `${gapFor(most, 18, 500)}ms` })}>
			<p className='mb-3 text-sm text-white/85'>One line for every game. Taller is a better rating.</p>
			<ul className='space-y-2'>
				{seasons.map((s, row) => {
					const on = open === s.season;
					return (
						<li key={s.season} className='mo-strip' data-open={on} style={step(row, { "--row": row })}>
							<button type='button' aria-expanded={on} aria-label={`${s.season}, ${gamesOf(s.games.length)}, ${on ? "hide" : "show"} results`} onClick={() => setOpen(on ? null : s.season)}>
								<span className='w-[62px] shrink-0 text-left'>
									<b className='block text-[15px] leading-5'>{s.season}</b>
									<span className='block text-[13px] leading-[18px] text-white/85'>{gamesOf(s.games.length)}</span>
								</span>
								<span className='mo-strip-bars' style={{ height: STRIP_HEIGHT }} aria-hidden='true'>
									{s.games.map((g, i) => (
										<span key={g.id || i} style={step(i)}>
											{g.goals > 0 ? <Ball size={8} /> : null}
											<i style={{ height: barHeight(g.rating), background: colourOf(g.result) }} />
										</span>
									))}
								</span>
								<ChevronDownIcon className='h-4 w-4 shrink-0 text-dorkinians-yellow transition-transform' style={{ rotate: on ? "180deg" : undefined }} aria-hidden='true' />
							</button>
							<Unfold open={on}>
								<ul className='mo-strip-games'>
									{s.games.map((g, i) => (
										<li key={g.id || i} style={step(Math.min(i, 8))}>
											<i style={{ background: colourOf(g.result) }} />
											<span className='sr-only'>{WORDS[g.result] ?? ""}</span>
											<span className='min-w-0 flex-1 truncate'>{g.opposition || "Unknown"}</span>
											{g.goals > 0 ? (
												<span className='flex items-center gap-1' aria-label={`${g.goals} scored`}>
													<Ball size={13} />
													{g.goals > 1 ? g.goals : null}
												</span>
											) : null}
											<b>
												{g.scored}-{g.conceded}
											</b>
											<b className='w-8 text-right text-dorkinians-yellow'>{g.rating == null ? "-" : g.rating.toFixed(1)}</b>
										</li>
									))}
								</ul>
							</Unfold>
						</li>
					);
				})}
			</ul>
			<button type='button' onClick={onAll} className='mt-3 min-h-[44px] w-full rounded-2xl bg-dorkinians-yellow px-4 text-sm font-semibold text-black' data-testid='see-all-games'>
				See all {gamesOf(total)}
			</button>
		</Reveal>
	);
}
