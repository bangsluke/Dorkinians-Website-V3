"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import SeasonStrips from "@/components/motion/SeasonStrips";
import { SeasonStripsSketch } from "@/components/skeletons/Sketches";
import { useNavigationStore, type PlayerFilters } from "@/lib/stores/navigation";
import type { SeasonOfGames } from "@/lib/stats/seasonGames";
import { cachedFetch, generatePageCacheKey } from "@/lib/utils/pageCache";

/**
 * The All Games section: gets every game of a career in one request, once the section is close to the screen.
 * `stats` is the player's loaded numbers: when they change, the filters they were loaded with have too.
 */
export default function AllGamesStrips({ playerName, stats, filters, onAll }: { playerName: string; stats: { appearances?: unknown }; filters: PlayerFilters; onAll: () => void }) {
	const { getCachedPageData, setCachedPageData } = useNavigationStore();
	const [loaded, setLoaded] = useState<{ playerName: string; seasons: SeasonOfGames[] | null } | null>(null);
	const latest = useRef(filters);
	useEffect(() => {
		latest.current = filters;
	});
	useEffect(() => {
		let gone = false;
		const body = { playerName, filters: latest.current };
		cachedFetch("/api/player-games-by-season", {
			method: "POST",
			body,
			cacheKey: generatePageCacheKey("stats", "player-stats", "player-games-by-season", body),
			getCachedPageData,
			setCachedPageData,
		})
			.then((data) => {
				if (!gone) setLoaded({ playerName, seasons: data.seasons ?? [] });
			})
			.catch(() => {
				if (!gone) setLoaded({ playerName, seasons: null });
			});
		return () => {
			gone = true;
		};
	}, [playerName, stats, getCachedPageData, setCachedPageData]);
	const seasons = useMemo(() => loaded?.seasons?.filter((s) => s.games.length > 0) ?? [], [loaded]);

	if (loaded?.playerName !== playerName) return <SeasonStripsSketch />;
	if (seasons.length > 0) return <SeasonStrips key={playerName} seasons={seasons} playKey={playerName} onAll={onAll} />;
	if (loaded.seasons) return <p className='text-sm text-white/85'>No games to show for the current filters.</p>;
	// The games would not load: the full list can still be tried.
	return (
		<button type='button' onClick={onAll} className='house-btn'>
			See all games
		</button>
	);
}
