"use client";

import { wentToPens } from "@/lib/utils/shootout";
import { useEffect, useMemo, useRef, useState } from "react";
import SharePlane from "@/components/motion/SharePlane";
import { isMotionOn, useMatchday } from "@/lib/motion/preference";
import { createPortal } from "react-dom";
import { ArrowDownTrayIcon, FunnelIcon, ShareIcon, XMarkIcon } from "@heroicons/react/24/outline";
import Button from "@/components/ui/Button";
import { useFeatureRelease } from "@/lib/features/appVersionGate";
import { closeShareDialog, useShareDialog, type ShareSubject } from "@/lib/share/shareDialogStore";
import { useNavigationStore, type PlayerFilters, type StatsSubPage } from "@/lib/stores/navigation";
import { getActiveFilterCount } from "@/lib/utils/filterUtils";
import {
	cardsFor,
	ignoresFilters,
	isTopPlayersCard,
	SHARE_SIZES,
	shareImageUrl,
	TOP_STATS,
	type ShareCardId,
	type ShareChoice,
	type ShareKind,
	type ShareSize,
	type TopStat,
} from "@/lib/share/cards";

const heading = ({ kind = "player", secondPlayer }: Pick<ShareSubject, "kind" | "secondPlayer">): string =>
	secondPlayer ? "Share comparison" : kind === "player" ? "Share stats" : `Share ${kind} stats`;
type Image = { url: string; file: File };
type Result = { status: "ready"; image: Image } | { status: "error"; message: string };

type Loaded<T> = { data: T | null; failed: boolean };

function useJson<T>(url: string | null): Loaded<T> {
	const [result, setResult] = useState<{ url: string } & Loaded<T>>();
	useEffect(() => {
		if (!url) return;
		const controller = new AbortController();
		fetch(url, { signal: controller.signal })
			.then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
			.then((data: T) => setResult({ url, data, failed: false }))
			.catch(() => {
				if (!controller.signal.aborted) setResult({ url, data: null, failed: true });
			});
		return () => controller.abort();
	}, [url]);
	return result && result.url === url ? result : { data: null, failed: false };
}

const SELECT_CLASS = "min-h-[44px] w-full min-w-0 rounded-lg border border-white/20 bg-[#1c1c1c] px-3 text-base text-white";

type Game = { fixtureId: string; date: string; opposition: string; result: string; status?: string | null; dorkiniansGoals: number; conceded: number };

/** Starts on the player's best game; choosing a season lists its games, latest first. */
function GamePicker({
	playerName,
	filters,
	value,
	onChange,
}: {
	playerName: string;
	filters: PlayerFilters;
	value: string;
	onChange: (fixtureId: string) => void;
}) {
	const [season, setSeason] = useState("");
	// Both routes decode `filters` a second time
	const query = `playerName=${encodeURIComponent(playerName)}&filters=${encodeURIComponent(encodeURIComponent(JSON.stringify(filters)))}`;
	const seasons = useJson<{ seasons: { season: string }[] }>(`/api/player-seasons-games?${query}`);
	const list = useJson<{ games: Game[] }>(season ? `/api/player-season-games?${query}&season=${encodeURIComponent(season)}` : null);
	const games = list.data?.games;
	const latest = games?.slice(-1)[0]?.fixtureId ?? "";
	const known = games?.some((game) => game.fixtureId === value);

	useEffect(() => {
		if (games && !known && value !== latest) onChange(latest);
	}, [games, known, latest, onChange, value]);

	return (
		<div className='flex flex-col gap-3'>
			<label className='block text-xs text-white/70'>
				<span className='mb-1.5 block'>Which match</span>
				<select
					data-testid='share-stats-season'
					className={SELECT_CLASS}
					value={season}
					onChange={(event) => {
						setSeason(event.target.value);
						if (!event.target.value) onChange("");
					}}>
					<option value=''>Most fantasy points</option>
					{[...(seasons.data?.seasons ?? [])].reverse().map((entry) => (
						<option key={entry.season} value={entry.season}>{`Choose from ${entry.season}`}</option>
					))}
				</select>
			</label>
			{season && (
				<label className='block text-xs text-white/70'>
					<span className='mb-1.5 block'>Game</span>
					<select
						data-testid='share-stats-game'
						className={SELECT_CLASS}
						value={known ? value : ""}
						disabled={!games?.length}
						onChange={(event) => onChange(event.target.value)}>
						{!known && <option value=''>{games ? "No games" : list.failed ? "Unavailable" : "Loading…"}</option>}
						{[...(games ?? [])].reverse().map((game) => (
							<option key={game.fixtureId} value={game.fixtureId}>
								{`${game.date.slice(8, 10)}/${game.date.slice(5, 7)} ${game.opposition} (${game.result} ${game.dorkiniansGoals}-${game.conceded}${wentToPens({ result: game.result, ours: game.dorkiniansGoals, theirs: game.conceded, status: game.status }) ? " on pens" : ""})`}
							</option>
						))}
					</select>
				</label>
			)}
			{(seasons.failed || list.failed) && (
				<p role='alert' className='text-sm'>
					{"The list of games couldn't be loaded."}
				</p>
			)}
		</div>
	);
}

/** The page's filters, held still while the filter pane is open: it changes them on every tap, before they are applied. */
function usePageFilters(page: StatsSubPage) {
	const live = useNavigationStore((state) => (state.currentStatsSubPage === page ? state.playerFilters : state.playerFiltersByPage[page]));
	const editing = useNavigationStore((state) => state.isFilterSidebarOpen);
	const filterData = useNavigationStore((state) => state.filterData);
	const [settled, setSettled] = useState(live);
	if (!editing && settled !== live) setSettled(live);

	const filters = useMemo<PlayerFilters>(() => {
		// The pane ticks every team when it opens, which is the same as not filtering by team
		const allTeams = filterData.teams.length > 0 && filterData.teams.every((team) => settled.teams?.includes(team.name));
		return allTeams ? { ...settled, teams: [] } : settled;
	}, [settled, filterData]);
	return { filters, activeCount: getActiveFilterCount(settled, filterData), editing };
}

const ICON_BUTTON =
	"relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 transition-colors hover:bg-white/20";

function ShareDialog({ kind = "player", name, secondPlayer, filters: fixedFilters, onClose }: ShareSubject & { onClose: () => void }) {
	const page: StatsSubPage = secondPlayer ? "comparison" : `${kind}-stats`;
	const { filters: pageFilters, activeCount, editing } = usePageFilters(page);
	const filters = fixedFilters ?? pageFilters;
	const [card, setCard] = useState<ShareCardId>(secondPlayer ? "comparison" : cardsFor(kind)[0].id);
	const [size, setSize] = useState<ShareSize>("portrait");
	const [fixture, setFixture] = useState("");
	const [stat, setStat] = useState<TopStat>("fantasyPoints");
	const [attempt, setAttempt] = useState(0);
	const [result, setResult] = useState<{ key: string; value: Result } | null>(null);
	const [sent, setSent] = useState<{ url: string; ratio: number; word: string } | null>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const choice: ShareChoice = secondPlayer
		? { with: secondPlayer }
		: card === "match" && fixture
			? { fixture }
			: isTopPlayersCard(card)
				? { stat }
				: {};
	const source = shareImageUrl(card, size, name, filters, choice);
	const key = `${attempt}:${source}`;
	// A result for an earlier choice counts as still loading
	const state: Result | { status: "loading" } = result?.key === key ? result.value : { status: "loading" };

	// Download the picture before the tap: iPhones refuse to open the share sheet after a long wait
	useEffect(() => {
		const controller = new AbortController();
		let objectUrl: string | undefined;
		const setState = (value: Result) => setResult({ key, value });
		(async () => {
			try {
				const response = await fetch(source, { signal: controller.signal });
				if (!response.ok) {
					const message =
						response.status === 422 ? "There isn't enough data for this graphic with your current filters." : "The graphic couldn't be built.";
					setState({ status: "error", message });
					return;
				}
				const blob = await response.blob();
				if (controller.signal.aborted) return;
				objectUrl = URL.createObjectURL(blob);
				const file = new File([blob], `${name.replace(/\s+/g, "-")}-${card}.png`, { type: "image/png" });
				setState({ status: "ready", image: { url: objectUrl, file } });
			} catch {
				if (!controller.signal.aborted) setState({ status: "error", message: "The graphic couldn't be loaded. Check your connection." });
			}
		})();
		return () => {
			controller.abort();
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [source, key, card, name]);

	useEffect(() => {
		const opener = document.activeElement as HTMLElement | null;
		closeRef.current?.focus();
		// The filter pane sits on top of the dialog, so Escape isn't meant for the dialog then
		const onKey = (event: KeyboardEvent) => event.key === "Escape" && !useNavigationStore.getState().isFilterSidebarOpen && onClose();
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("keydown", onKey);
			// The button may have been redrawn while the dialog was open
			(opener?.isConnected ? opener : document.querySelector<HTMLElement>('[data-testid="share-stats-button"]'))?.focus();
		};
	}, [onClose]);

	const download = ({ url, file }: Image) => {
		const link = document.createElement("a");
		link.href = url;
		link.download = file.name;
		link.click();
		if (isMotionOn()) setSent({ url, ratio: SHARE_SIZES[size].width / SHARE_SIZES[size].height, word: "Saved" });
	};

	const share = async (image: Image) => {
		const data = { files: [image.file] };
		if (!navigator.canShare?.(data)) return download(image);
		try {
			await navigator.share(data);
			if (isMotionOn()) setSent({ url: image.url, ratio: SHARE_SIZES[size].width / SHARE_SIZES[size].height, word: "On its way" });
		} catch (error) {
			// Closing the share sheet is a choice, not a failure
			if ((error as Error).name !== "AbortError") download(image);
		}
	};

	const ready = state.status === "ready" ? state.image : null;
	const matchday = useMatchday();

	const openFilters = () => {
		const { currentStatsSubPage, setStatsSubPage, openFilterSidebar } = useNavigationStore.getState();
		// Opened from the menu on another page: the pane edits the filters of the page behind it
		if (currentStatsSubPage !== page) setStatsSubPage(page);
		openFilterSidebar();
	};

	const filterHint = fixedFilters
		? "This graphic covers all games. Share from the Stats page to filter it."
		: ignoresFilters(card) || (card === "match" && fixture)
			? "Filters don't change this graphic."
			: "Use the filter button at the top to choose which games this graphic covers.";

	return createPortal(
		<div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/70 md:p-3' onClick={onClose}>
			<div
				role='dialog'
				aria-modal={!editing}
				aria-labelledby='share-stats-title'
				data-testid='share-stats-dialog'
				className='flex h-[100dvh] w-full flex-col bg-[#0f0f0f] pt-[env(safe-area-inset-top)] text-white md:h-full md:max-h-[1000px] md:max-w-6xl md:rounded-xl md:pt-0'
				onClick={(event) => event.stopPropagation()}>
				<div className='flex shrink-0 items-center justify-between border-b border-white/20 px-4 py-2'>
					<h2 id='share-stats-title' className={`pop-title text-lg font-bold ${matchday ? "text-white" : "text-dorkinians-yellow"}`}>
						{heading({ kind, secondPlayer })}
					</h2>
					<div className='flex items-center gap-1'>
						{!fixedFilters && (
							<button
								type='button'
								aria-label='Open filters'
								title='Open filters'
								data-testid='share-stats-filters'
								className={ICON_BUTTON}
								onClick={openFilters}>
								<FunnelIcon className='h-6 w-6' />
								{activeCount > 0 && (
									<span className='absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-dorkinians-yellow px-1 text-xs font-bold text-black'>
										{activeCount}
									</span>
								)}
							</button>
						)}
						<button ref={closeRef} type='button' aria-label='Close' className={ICON_BUTTON} onClick={onClose}>
							<XMarkIcon className='h-6 w-6' />
						</button>
					</div>
				</div>
				<div className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-3 md:flex-row md:gap-6 md:overflow-hidden md:p-4'>
					<div className='flex flex-1 flex-col gap-2 md:min-w-0'>
						<div className='relative min-h-[33dvh] flex-1'>
							<div className='absolute inset-0 flex items-center justify-center'>
								{state.status === "loading" && <p role='status'>Building your graphic…</p>}
								{state.status === "error" && (
									<div role='alert' className='text-center'>
										<p className='mb-3'>{state.message}</p>
										<Button variant='tertiary' className='min-h-[44px]' onClick={() => setAttempt((value) => value + 1)}>
											Try again
										</Button>
									</div>
								)}
								{state.status === "ready" && (
									// eslint-disable-next-line @next/next/no-img-element -- blob URL
									<img
										src={state.image.url}
										alt={`${name} share card preview`}
										data-testid='share-stats-preview'
										className='max-h-full max-w-full rounded-lg object-contain'
									/>
								)}
							</div>
						</div>
						<p data-testid='share-stats-filter-hint' className='text-center text-xs text-white/70'>
							{filterHint}
						</p>
					</div>
					<div className='flex shrink-0 flex-col gap-4 md:w-80 md:overflow-y-auto'>
						{!secondPlayer && (
							<label className='block text-xs text-white/70'>
								<span className='mb-1.5 block'>Stats to show</span>
								<select
									data-testid='share-stats-card'
									className={SELECT_CLASS}
									value={card}
									onChange={(event) => setCard(event.target.value as ShareCardId)}>
									{cardsFor(kind).map((entry) => (
										<option key={entry.id} value={entry.id}>
											{entry.title}
										</option>
									))}
								</select>
								<span className='mt-1.5 block'>{cardsFor(kind).find((entry) => entry.id === card)?.description}</span>
							</label>
						)}
						{card === "match" && <GamePicker playerName={name} filters={filters} value={fixture} onChange={setFixture} />}
						{isTopPlayersCard(card) && (
							<label className='block text-xs text-white/70'>
								<span className='mb-1.5 block'>Ranked by</span>
								<select
									data-testid='share-stats-ranking'
									className={SELECT_CLASS}
									value={stat}
									onChange={(event) => setStat(event.target.value as TopStat)}>
									{Object.entries(TOP_STATS).map(([id, label]) => (
										<option key={id} value={id}>
											{label}
										</option>
									))}
								</select>
							</label>
						)}
						<div role='group' aria-labelledby='share-stats-shape-label'>
							<p id='share-stats-shape-label' className='mb-1.5 text-xs text-white/70'>
								Shape
							</p>
							{/* Joined up like the site's other toggles, so it doesn't read as another row of action buttons */}
							<div className='flex overflow-hidden rounded-md border border-white/20'>
								{(Object.keys(SHARE_SIZES) as ShareSize[]).map((key) => (
									<button
										key={key}
										type='button'
										aria-pressed={size === key}
										className={`min-h-[44px] flex-1 border-r border-white/20 text-sm last:border-r-0 ${size === key ? "bg-dorkinians-yellow font-semibold text-black" : "text-white hover:bg-white/10"}`}
										onClick={() => setSize(key)}>
										{SHARE_SIZES[key].label}
									</button>
								))}
							</div>
						</div>
						<div className='sticky bottom-0 mt-auto flex gap-3 border-t border-white/20 bg-[#0f0f0f] pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-0'>
							<Button
								variant='tertiary'
								disabled={!ready}
								className='min-h-[48px] flex-1'
								iconLeft={<ArrowDownTrayIcon className='h-5 w-5' />}
								onClick={() => ready && download(ready)}>
								Download
							</Button>
							<Button
								variant='secondary'
								data-testid='share-stats-share'
								disabled={!ready}
								className='min-h-[48px] flex-1'
								iconLeft={<ShareIcon className='h-5 w-5' />}
								onClick={() => ready && share(ready)}>
								Share
							</Button>
						</div>
					</div>
				</div>
			</div>
			{sent ? <SharePlane image={sent.url} ratio={sent.ratio} word={sent.word} onDone={() => setSent(null)} /> : null}
		</div>,
		document.body,
	);
}

/**
 * Render once on each page with a share button. On the Stats page it sits outside the sub-pages: Player Stats swaps
 * to a skeleton while it refreshes, which removes the button, and would close a dialog kept beside it.
 */
export function ShareStatsDialogHost() {
	const subject = useShareDialog((state) => state.subject);
	useEffect(() => closeShareDialog, []);
	return subject && <ShareDialog {...subject} onClose={closeShareDialog} />;
}

export default function ShareStatsButton({
	kind,
	name,
	secondPlayer,
	filters,
	testId = "share-stats-button",
	onOpen,
}: ShareSubject & { testId?: string; onOpen?: () => void }) {
	const released = useFeatureRelease("shareStatsCard");
	if (!released) return null;
	return (
		<Button
			variant='secondary'
			size='sm'
			data-testid={testId}
			className='min-h-[44px]'
			iconLeft={<ShareIcon className='h-5 w-5' />}
			onClick={() => {
				onOpen?.();
				useShareDialog.setState({ subject: { kind, name, secondPlayer, filters } });
			}}>
			{heading({ kind, secondPlayer })}
		</Button>
	);
}
