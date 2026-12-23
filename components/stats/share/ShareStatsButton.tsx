"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { useFeatureRelease } from "@/lib/features/appVersionGate";
import type { PlayerFilters } from "@/lib/stores/navigation";
import { SHARE_CARDS, SHARE_SIZES, shareImageUrl, type ShareCardId, type ShareSize } from "@/lib/share/cards";

type Image = { url: string; file: File };
type Result = { status: "ready"; image: Image } | { status: "error"; message: string };

function ShareDialog({ playerName, filters, onClose }: { playerName: string; filters: PlayerFilters; onClose: () => void }) {
	const [card, setCard] = useState<ShareCardId>("key-performance");
	const [size, setSize] = useState<ShareSize>("portrait");
	const [attempt, setAttempt] = useState(0);
	const [result, setResult] = useState<{ key: string; value: Result } | null>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const source = shareImageUrl(card, size, playerName, filters);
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

	const option = (selected: boolean) =>
		`min-h-[44px] rounded-lg border px-3 text-sm font-medium ${selected ? "border-dorkinians-yellow bg-dorkinians-yellow text-black" : "border-white/30 text-white hover:bg-white/10"}`;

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
					{state.status === "loading" && <p role='status'>Making your picture…</p>}
					{state.status === "error" && (
						<div role='alert' className='text-center'>
							<p className='mb-3'>{state.message}</p>
							<button type='button' className={option(false)} onClick={() => setAttempt((value) => value + 1)}>
								Try again
							</button>
						</div>
					)}
					{state.status === "ready" && (
						// eslint-disable-next-line @next/next/no-img-element -- blob URL
						<img src={state.image.url} alt={`${playerName} share card preview`} data-testid='share-stats-preview' className='max-h-full max-w-full rounded-lg object-contain' />
					)}
				</div>
				<div className='flex flex-1 flex-col gap-3'>
					<div className='flex items-center justify-between'>
						<h2 id='share-stats-title' className='text-lg font-bold text-dorkinians-yellow'>
							Share stats
						</h2>
						<button ref={closeRef} type='button' aria-label='Close' className='min-h-[44px] min-w-[44px] text-2xl' onClick={onClose}>
							×
						</button>
					</div>
					<div role='group' aria-label='Card' className='grid grid-cols-2 gap-2'>
						{SHARE_CARDS.map((entry) => (
							<button key={entry.id} type='button' aria-pressed={card === entry.id} className={option(card === entry.id)} onClick={() => setCard(entry.id)}>
								{entry.title}
							</button>
						))}
					</div>
					<div role='group' aria-label='Shape' className='grid grid-cols-3 gap-2'>
						{(Object.keys(SHARE_SIZES) as ShareSize[]).map((key) => (
							<button key={key} type='button' aria-pressed={size === key} className={option(size === key)} onClick={() => setSize(key)}>
								{SHARE_SIZES[key].label}
							</button>
						))}
					</div>
					<div className='mt-auto grid grid-cols-2 gap-2'>
						<button
							type='button'
							data-testid='share-stats-share'
							disabled={state.status !== "ready"}
							className='min-h-[44px] rounded-lg bg-dorkinians-yellow font-semibold text-black disabled:opacity-40'
							onClick={() => state.status === "ready" && share(state.image)}>
							Share
						</button>
						<button type='button' disabled={state.status !== "ready"} className={`${option(false)} disabled:opacity-40`} onClick={() => state.status === "ready" && download(state.image)}>
							Download
						</button>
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
 * Render once on the Stats page, outside the sub-pages. Player Stats swaps to a skeleton while it refreshes,
 * which removes the button, and would close a dialog kept beside it.
 */
export function ShareStatsDialogHost() {
	const subject = useShareDialog((state) => state.subject);
	useEffect(() => closeShareDialog, []);
	return subject && <ShareDialog {...subject} onClose={closeShareDialog} />;
}

export default function ShareStatsButton({ playerName, filters }: Subject) {
	const released = useFeatureRelease("shareStatsCard");
	if (!released) return null;
	return (
		<button
			type='button'
			data-testid='share-stats-button'
			className='min-h-[44px] rounded-lg border border-dorkinians-yellow px-4 text-sm font-semibold text-dorkinians-yellow hover:bg-dorkinians-yellow/10'
			onClick={() => useShareDialog.setState({ subject: { playerName, filters } })}>
			Share stats
		</button>
	);
}
