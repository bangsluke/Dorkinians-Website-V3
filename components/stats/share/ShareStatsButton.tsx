"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownTrayIcon, ShareIcon } from "@heroicons/react/24/outline";
import { create } from "zustand";
import Button from "@/components/ui/Button";
import { useFeatureRelease } from "@/lib/features/appVersionGate";
import type { PlayerFilters } from "@/lib/stores/navigation";
import { SHARE_CARDS, SHARE_SIZES, shareImageUrl, type ShareCardId, type ShareSize } from "@/lib/share/cards";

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

function PickerMessage({ failed, children }: { failed: boolean; children: string }) {
	return failed ? (
		<p role='alert' className='text-sm'>
			{children}
		</p>
	) : null;
}

function SecondPlayerPicker({ playerName, value, onChange }: { playerName: string; value: string; onChange: (name: string) => void }) {
	const { data, failed } = useJson<{ players: { playerName: string }[] }>("/api/players");
	return (
		<label className='block text-xs text-white/70'>
			<span className='mb-1.5 block'>Compare with</span>
			<select data-testid='share-stats-second-player' className={SELECT_CLASS} value={value} disabled={!data} onChange={(event) => onChange(event.target.value)}>
				<option value=''>{data || failed ? "Choose a player" : "Loading players…"}</option>
				{data?.players
					.filter((player) => player.playerName !== playerName)
					.map((player) => (
						<option key={player.playerName}>{player.playerName}</option>
					))}
			</select>
			<PickerMessage failed={failed}>{"The player list couldn't be loaded."}</PickerMessage>
		</label>
	);
}

type Game = { fixtureId: string; date: string; opposition: string; result: string; dorkiniansGoals: number; conceded: number };

/** Lists the games that match the filters, starting on the latest one. */
function GamePicker({ playerName, filters, value, onChange }: { playerName: string; filters: PlayerFilters; value: string; onChange: (fixtureId: string) => void }) {
	const [chosenSeason, setChosenSeason] = useState("");
	// Both routes decode `filters` a second time
	const query = `playerName=${encodeURIComponent(playerName)}&filters=${encodeURIComponent(encodeURIComponent(JSON.stringify(filters)))}`;
	const seasons = useJson<{ seasons: { season: string }[] }>(`/api/player-seasons-games?${query}`);
	const season = chosenSeason || seasons.data?.seasons.slice(-1)[0]?.season || "";
	const list = useJson<{ games: Game[] }>(season ? `/api/player-season-games?${query}&season=${encodeURIComponent(season)}` : null);
	const games = list.data?.games;
	const latest = games?.slice(-1)[0]?.fixtureId ?? "";
	const known = games?.some((game) => game.fixtureId === value);

	useEffect(() => {
		if (games && !known && value !== latest) onChange(latest);
	}, [games, known, latest, onChange, value]);

	return (
		<div className='grid grid-cols-[2fr_3fr] gap-2'>
			<label className='block min-w-0 text-xs text-white/70'>
				<span className='mb-1.5 block'>Season</span>
				<select data-testid='share-stats-season' className={SELECT_CLASS} value={season} disabled={!seasons.data} onChange={(event) => setChosenSeason(event.target.value)}>
					{!season && <option value=''>{seasons.data ? "No games" : "Loading…"}</option>}
					{[...(seasons.data?.seasons ?? [])].reverse().map((entry) => (
						<option key={entry.season}>{entry.season}</option>
					))}
				</select>
			</label>
			<label className='block min-w-0 text-xs text-white/70'>
				<span className='mb-1.5 block'>Game</span>
				<select data-testid='share-stats-game' className={SELECT_CLASS} value={known ? value : ""} disabled={!games?.length} onChange={(event) => onChange(event.target.value)}>
					{!known && <option value=''>{games || (seasons.data && !season) ? "No games" : "Loading…"}</option>}
					{[...(games ?? [])].reverse().map((game) => (
						<option key={game.fixtureId} value={game.fixtureId}>
							{`${game.date.slice(8, 10)}/${game.date.slice(5, 7)} ${game.opposition} (${game.result} ${game.dorkiniansGoals}-${game.conceded})`}
						</option>
					))}
				</select>
			</label>
			<PickerMessage failed={seasons.failed || list.failed}>{"The games couldn't be loaded."}</PickerMessage>
		</div>
	);
}

function ShareDialog({ playerName, filters, onClose }: { playerName: string; filters: PlayerFilters; onClose: () => void }) {
	const [card, setCard] = useState<ShareCardId>("key-performance");
	const [size, setSize] = useState<ShareSize>("portrait");
	const [secondPlayer, setSecondPlayer] = useState("");
	const [fixture, setFixture] = useState("");
	const [attempt, setAttempt] = useState(0);
	const [result, setResult] = useState<{ key: string; value: Result } | null>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const waitingFor = card === "comparison" && !secondPlayer ? "Choose a player to compare with." : card === "match" && !fixture ? "Choose a game." : null;
	const choice = card === "comparison" ? { with: secondPlayer } : card === "match" ? { fixture } : {};
	const source = waitingFor ? null : shareImageUrl(card, size, playerName, filters, choice);
	const key = `${attempt}:${source}`;
	// A result for an earlier choice counts as still loading
	const state: Result | { status: "loading" } = result?.key === key ? result.value : { status: "loading" };

	// Download the picture before the tap: iPhones refuse to open the share sheet after a long wait
	useEffect(() => {
		if (!source) return;
		const controller = new AbortController();
		let objectUrl: string | undefined;
		const setState = (value: Result) => setResult({ key, value });
		(async () => {
			try {
				const response = await fetch(source, { signal: controller.signal });
				if (!response.ok) {
					const message = response.status === 422 ? "There aren't enough games for this card with your current filters." : "The picture couldn't be made.";
					setState({ status: "error", message });
					return;
				}
				const blob = await response.blob();
				if (controller.signal.aborted) return;
				objectUrl = URL.createObjectURL(blob);
				const file = new File([blob], `${playerName.replace(/\s+/g, "-")}-${card}.png`, { type: "image/png" });
				setState({ status: "ready", image: { url: objectUrl, file } });
			} catch {
				if (!controller.signal.aborted) setState({ status: "error", message: "The picture couldn't be loaded. Check your connection." });
			}
		})();
		return () => {
			controller.abort();
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [source, key, card, playerName]);

	useEffect(() => {
		const opener = document.activeElement as HTMLElement | null;
		closeRef.current?.focus();
		const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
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
	};

	const share = async (image: Image) => {
		const data = { files: [image.file] };
		if (!navigator.canShare?.(data)) return download(image);
		try {
			await navigator.share(data);
		} catch (error) {
			// Closing the share sheet is a choice, not a failure
			if ((error as Error).name !== "AbortError") download(image);
		}
	};

	const ready = state.status === "ready" ? state.image : null;

	return createPortal(
		<div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3' onClick={onClose}>
			<div
				role='dialog'
				aria-modal='true'
				aria-labelledby='share-stats-title'
				data-testid='share-stats-dialog'
				className='flex max-h-full w-full max-w-3xl flex-col gap-3 overflow-y-auto rounded-xl bg-[#0f0f0f] p-4 text-white md:flex-row md:gap-6'
				onClick={(event) => event.stopPropagation()}>
				<div className='flex h-[42dvh] shrink-0 items-center justify-center md:h-[70dvh] md:w-1/2'>
					{state.status === "loading" && <p role='status'>{waitingFor ?? "Making your picture…"}</p>}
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
						<img src={state.image.url} alt={`${playerName} share card preview`} data-testid='share-stats-preview' className='max-h-full max-w-full rounded-lg object-contain' />
					)}
				</div>
				<div className='flex flex-1 flex-col gap-4'>
					<div className='flex items-center justify-between'>
						<h2 id='share-stats-title' className='text-lg font-bold text-dorkinians-yellow'>
							Share stats
						</h2>
						<button ref={closeRef} type='button' aria-label='Close' className='min-h-[44px] min-w-[44px] text-2xl' onClick={onClose}>
							×
						</button>
					</div>
					<div role='group' aria-labelledby='share-stats-card-label'>
						<p id='share-stats-card-label' className='mb-1.5 text-xs text-white/70'>
							Stats to show
						</p>
						<div className='flex flex-wrap gap-2'>
							{SHARE_CARDS.map((entry) => (
								<button
									key={entry.id}
									type='button'
									aria-pressed={card === entry.id}
									className={`min-h-[44px] flex-auto rounded-lg border px-3 text-sm ${card === entry.id ? "border-dorkinians-yellow bg-dorkinians-yellow/15 font-semibold text-dorkinians-yellow" : "border-white/20 text-white hover:bg-white/10"}`}
									onClick={() => setCard(entry.id)}>
									{entry.title}
								</button>
							))}
						</div>
					</div>
					{card === "comparison" && <SecondPlayerPicker playerName={playerName} value={secondPlayer} onChange={setSecondPlayer} />}
					{card === "match" && <GamePicker playerName={playerName} filters={filters} value={fixture} onChange={setFixture} />}
					<div role='group' aria-labelledby='share-stats-shape-label'>
						<p id='share-stats-shape-label' className='mb-1.5 text-xs text-white/70'>
							Picture shape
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
					<div className='sticky -bottom-4 -mb-4 mt-auto flex gap-3 border-t border-white/20 bg-[#0f0f0f] py-4'>
						<Button variant='tertiary' disabled={!ready} className='min-h-[48px] flex-1' iconLeft={<ArrowDownTrayIcon className='h-5 w-5' />} onClick={() => ready && download(ready)}>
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
		</div>,
		document.body,
	);
}

type Subject = { playerName: string; filters: PlayerFilters };

const useShareDialog = create<{ subject: Subject | null }>(() => ({ subject: null }));
const closeShareDialog = () => useShareDialog.setState({ subject: null });

/**
 * Render once on each page with a share button. On the Stats page it sits outside the sub-pages: Player Stats swaps
 * to a skeleton while it refreshes, which removes the button, and would close a dialog kept beside it.
 */
export function ShareStatsDialogHost() {
	const subject = useShareDialog((state) => state.subject);
	useEffect(() => closeShareDialog, []);
	return subject && <ShareDialog {...subject} onClose={closeShareDialog} />;
}

export default function ShareStatsButton({ playerName, filters, testId = "share-stats-button", onOpen }: Subject & { testId?: string; onOpen?: () => void }) {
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
				useShareDialog.setState({ subject: { playerName, filters } });
			}}>
			Share stats
		</Button>
	);
}
