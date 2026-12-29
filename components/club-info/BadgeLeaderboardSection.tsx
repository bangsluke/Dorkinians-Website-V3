"use client";

import { RaceSketch } from "@/components/skeletons/Sketches";
import { useEffect, useState } from "react";
import { useNavigationStore } from "@/lib/stores/navigation";
import { cachedFetch, generatePageCacheKey } from "@/lib/utils/pageCache";
import Skeleton from "@/components/skeletons/Bone";
import { appConfig } from "@/config-and-release/config";
import { peekPlayerPhotoThumb } from "@/lib/hooks/usePlayerPhotos";
import { launchPhoto } from "@/lib/motion/flight";
import { BadgeRace } from "@/components/motion/scenes/clubinfo";
import { useMatchday } from "@/lib/motion/preference";

type Row = { playerName: string; totalBadges: number; highestBadgeTier: string | null };
type TierRow = { playerName: string; count: number };

export default function BadgeLeaderboardSection() {
	const matchday = useMatchday();
	const { getCachedPageData, setCachedPageData } = useNavigationStore();
	const selectPlayer = useNavigationStore((s) => s.selectPlayer);
	const setMainPage = useNavigationStore((s) => s.setMainPage);
	const setStatsSubPage = useNavigationStore((s) => s.setStatsSubPage);
	const [mostBadges, setMostBadges] = useState<Row[]>([]);
	const [mostDiamond, setMostDiamond] = useState<TierRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const goToPlayer = (playerName: string) => {
		launchPhoto(playerName, peekPlayerPhotoThumb(playerName, 120));
		selectPlayer(playerName, "picker");
		setStatsSubPage("player-stats");
		setMainPage("stats");
	};

	// Extra idle gate after LazyWhenVisible mounts — avoids competing with club first paint
	const [fetchEnabled, setFetchEnabled] = useState(false);
	useEffect(() => {
		let idleId: number | undefined;
		let timeoutId: ReturnType<typeof setTimeout> | undefined;
		const enable = (): void => setFetchEnabled(true);
		if (typeof requestIdleCallback !== "undefined") {
			idleId = requestIdleCallback(enable, { timeout: 2000 });
		} else {
			timeoutId = setTimeout(enable, 1200);
		}
		return () => {
			if (idleId !== undefined && typeof cancelIdleCallback !== "undefined") {
				cancelIdleCallback(idleId);
			}
			if (timeoutId !== undefined) {
				clearTimeout(timeoutId);
			}
		};
	}, []);

	useEffect(() => {
		if (!fetchEnabled) return;
		let cancelled = false;
		(async () => {
			setLoading(true);
			setError(null);
			try {
				const cacheKey = generatePageCacheKey("club-info", "club-information", "badge-leaderboard", {});
				const data = await cachedFetch("/api/club-badge-leaderboard", {
					method: "GET",
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				if (cancelled) return;
				setMostBadges(Array.isArray(data.mostBadges) ? data.mostBadges : []);
				setMostDiamond(Array.isArray(data.mostDiamond) ? data.mostDiamond : []);
			} catch {
				if (!cancelled) {
					setError("Could not load badge leaderboard");
					setMostBadges([]);
					setMostDiamond([]);
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [fetchEnabled, getCachedPageData, setCachedPageData]);

	if (matchday && (loading || appConfig.forceSkeletonView)) {
		return (
			<div data-testid='badge-leaderboard-section'>
				<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Achievement Leaderboard</h3>
				<RaceSketch />
			</div>
		);
	}

	if (appConfig.forceSkeletonView) {
		return (
			<div data-testid='badge-leaderboard-section'>
				<Skeleton height={22} width='55%' className='mb-3' />
				<Skeleton count={4} height={16} className='mb-2' />
			</div>
		);
	}

	if (loading) {
		return (
			<div data-testid='badge-leaderboard-section'>
				<Skeleton height={22} width='55%' className='mb-3' />
				<Skeleton count={5} height={14} className='mb-2' />
			</div>
		);
	}

	if (error) {
		return (
			<div data-testid='badge-leaderboard-section'>
				<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Achievement Leaderboard</h3>
				<p className='text-white/70 text-sm'>{error}</p>
			</div>
		);
	}

	const empty = mostBadges.length === 0 && mostDiamond.length === 0;

	return (
		<div data-testid='badge-leaderboard-section' data-depth>
			<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Achievement Leaderboard</h3>
			{empty ? (
				<p className='text-white/70 text-xs md:text-sm'>No badge data yet. Run a full database seed with Feature 9 enabled.</p>
			) : matchday ? (
				<div className='space-y-6'>
					{mostBadges.length > 0 ? (
						<BadgeRace
							title='Most Badges Earned'
							playKey='most'
							onPick={goToPlayer}
							rows={mostBadges.map((r) => ({ playerName: r.playerName, count: Math.round(r.totalBadges) }))}
						/>
					) : null}
					{mostDiamond.length > 0 ? (
						<BadgeRace title='Most Diamond Badges' playKey='diamond' diamonds onPick={goToPlayer} rows={mostDiamond.map((r) => ({ playerName: r.playerName, count: Math.round(r.count) }))} />
					) : null}
				</div>
			) : (
				<div className='space-y-5 text-xs md:text-sm'>
					{mostBadges.length > 0 && (
						<div>
							<h4 className='sub-title text-base md:text-lg font-bold text-white mb-4'>Most Badges Earned</h4>
							<div className='rounded-lg border border-white/10 bg-white/[0.03] overflow-hidden divide-y divide-white/10'>
								{mostBadges.map((r) => (
									<div key={r.playerName} className='flex items-baseline justify-between gap-2 px-2 py-2.5 md:px-3 md:py-3'>
										<button
											type='button'
											className='text-left text-[#E8C547] font-medium hover:underline min-w-0 shrink'
											onClick={() => goToPlayer(r.playerName)}>
											{r.playerName}
										</button>
										<span className='text-white/80 tabular-nums text-right shrink-0'>
											{Math.round(r.totalBadges)} badges
										</span>
									</div>
								))}
							</div>
						</div>
					)}
					{mostDiamond.length > 0 && (
						<div>
							<h4 className='sub-title text-base md:text-lg font-bold text-white mb-4'>Most Diamond Badges</h4>
							<div className='rounded-lg border border-white/10 bg-white/[0.03] overflow-hidden divide-y divide-white/10'>
								{mostDiamond.map((r) => (
									<div key={`d-${r.playerName}`} className='flex items-baseline justify-between gap-2 px-2 py-2.5 md:px-3 md:py-3'>
										<button
											type='button'
											className='text-left text-[#E8C547] font-medium hover:underline min-w-0 shrink'
											onClick={() => goToPlayer(r.playerName)}>
											{r.playerName}
										</button>
										<span className='text-white tabular-nums font-semibold shrink-0'>{Math.round(r.count)}</span>
									</div>
								))}
							</div>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
