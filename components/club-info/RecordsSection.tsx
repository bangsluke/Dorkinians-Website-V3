"use client";

import { RecordsSketch, Sketch } from "@/components/skeletons/Sketches";
import { useEffect, useRef, useState } from "react";
import { fireConfetti, fireSparks } from "@/lib/motion/particles";
import Carved from "@/components/motion/Carved";
import { useMatchday, useMotionOn } from "@/lib/motion/preference";
import { changedRecords, readSeen, writeSeen, type SeenRecord } from "@/lib/motion/seen";
import { useNavigationStore } from "@/lib/stores/navigation";
import { cachedFetch, generatePageCacheKey } from "@/lib/utils/pageCache";
import Skeleton from "@/components/skeletons/Bone";
import { formatXiTeamLabel } from "@/lib/utils/formatXiTeamLabel";

export interface ClubRecordDTO {
	id: string;
	category: string;
	recordName: string;
	recordValue: number;
	recordValueDisplay: string | null;
	holderName: string | null;
	holderTeam: string | null;
	season: string | null;
	additionalContext: string | null;
	currentChallenger: string | null;
	challengerValue: number | null;
}

/** "10 goals conceded" as the number, which is big, and what it counts, which is not. */
export function splitRecordValue(display: string): { value: string; unit: string | null } {
	const found = /^(\S*\d\S*)\s+(\D.*)$/.exec(display);
	return found ? { value: found[1], unit: found[2] } : { value: display, unit: null };
}

function formatRecordValueDisplay(rec: ClubRecordDTO): string {
	const recordName = String(rec.recordName || "").toLowerCase();
	if (rec.recordValueDisplay != null && String(rec.recordValueDisplay).trim() !== "") {
		const rawDisplay = String(rec.recordValueDisplay).trim();
		if (
			(recordName.includes("biggest win") || recordName.includes("most goals in a match")) &&
			rawDisplay.includes("-")
		) {
			const [lhs, rhs] = rawDisplay.split("-").map((part) => {
				const n = Number(part.trim());
				return Number.isFinite(n) ? String(Math.round(n)) : part.trim();
			});
			return `${lhs}-${rhs}`;
		}
		if (recordName.includes("highest single-match ftp")) {
			const n = Number(rawDisplay);
			if (Number.isFinite(n)) return String(Math.round(n));
		}
		return rawDisplay;
	}
	if (typeof rec.recordValue === "number" && Number.isFinite(rec.recordValue)) return String(Math.round(rec.recordValue));
	return String(rec.recordValue ?? "-");
}

function RecordRow({ rec, place, onPlayerClick, beaten }: { rec: ClubRecordDTO; place: number; onPlayerClick: (name: string) => void; beaten?: SeenRecord }) {
	const rowRef = useRef<HTMLDivElement>(null);
	const matchday = useMatchday();
	const hasChallenger = rec.currentChallenger && rec.challengerValue != null;
	const displayValue = formatRecordValueDisplay(rec);
	const { value: bigValue, unit } = splitRecordValue(displayValue);
	const teamLine = rec.holderTeam ? formatXiTeamLabel(rec.holderTeam) : null;

	if (matchday) {
		const holder = rec.holderName ?? teamLine;
		return (
			<Carved playKey={rec.id} place={place}>
				<div ref={rowRef} className='mo-stone-face'>
					<p className='mo-stone-what'>{rec.recordName}</p>
					<div className='mo-stone-row'>
						<div className='min-w-0'>
							{rec.holderName ? (
								<button type='button' data-testid={`record-holder-${rec.id}`} data-carve onClick={() => onPlayerClick(rec.holderName!)} className='mo-stone-name'>
									{rec.holderName}
								</button>
							) : (
								<span data-carve className='mo-stone-name'>{holder ?? "-"}</span>
							)}
							<p className='mo-stone-when'>{[rec.holderName ? teamLine : null, rec.season, rec.additionalContext].filter(Boolean).join(", ")}</p>
						</div>
						{beaten ? (
							<p className='relative font-bold tabular-nums'>
								<span className='mo-torn text-black/70' aria-hidden='true'>
									{beaten.holder} {beaten.value}
								</span>
								<span
									className='mo-new-record mo-stone-value inline-block'
									data-long={bigValue.length > 5 || undefined}
									onAnimationEnd={() => {
										fireSparks(rowRef.current, { count: 60, speed: 700 });
										fireConfetti(rowRef.current, { count: 80 });
									}}>
									{bigValue}
								</span>
								{unit ? <span className='mo-stone-unit'>{unit}</span> : null}
								<span className='block text-[13px] font-semibold'>New record</span>
							</p>
						) : (
							<p>
								<span className='mo-stone-value tabular-nums' data-stamp data-long={bigValue.length > 5 || undefined}>
									{bigValue}
								</span>
								{unit ? <span className='mo-stone-unit'>{unit}</span> : null}
							</p>
						)}
					</div>
					{hasChallenger ? (
						<p className='mo-stone-threat'>
							⚠ Under threat - {rec.currentChallenger} on {typeof rec.challengerValue === "number" ? Math.round(rec.challengerValue) : rec.challengerValue}
						</p>
					) : null}
				</div>
			</Carved>
		);
	}

	return (
		<div ref={rowRef} className={`px-2 py-2.5 md:px-3 md:py-3 ${hasChallenger ? "bg-yellow-400/5" : ""}`}>
			<div className='flex flex-row items-start justify-between gap-3'>
				<div className='flex-1 min-w-0'>
					<p className='text-white/85 text-xs md:text-sm'>{rec.recordName}</p>
					{rec.season ? <p className='text-white/50 text-[10px] md:text-xs mt-0.5'>{rec.season}</p> : null}
					{rec.additionalContext ? (
						<p className='text-white/55 text-[10px] md:text-xs mt-0.5'>{rec.additionalContext}</p>
					) : null}
				</div>
				<div className='flex flex-col items-end text-right shrink-0'>
					{rec.holderName ? (
						<button
							type='button'
							data-testid={`record-holder-${rec.id}`}
							onClick={() => onPlayerClick(rec.holderName!)}
							className='text-[#E8C547] text-xs md:text-sm font-semibold hover:underline text-right'>
							{rec.holderName}
						</button>
					) : teamLine ? (
						<span className='text-[#E8C547] text-xs md:text-sm font-semibold'>{teamLine}</span>
					) : (
						<span className='text-white/50 text-xs'>-</span>
					)}
					{teamLine && rec.holderName ? (
						<span className='text-white/45 text-[10px] md:text-xs mt-0.5'>{teamLine}</span>
					) : null}
					{beaten ? (
						<p className='relative text-white font-bold tabular-nums text-sm md:text-base mt-1'>
							<span className='mo-torn text-white/70' aria-hidden='true'>
								{beaten.holder} {beaten.value}
							</span>
							<span
								className='mo-new-record inline-block rounded border-2 border-dorkinians-yellow px-1.5 text-dorkinians-yellow'
								onAnimationEnd={() => {
									fireSparks(rowRef.current, { count: 60, speed: 700 });
									fireConfetti(rowRef.current, { count: 80 });
								}}>
								{displayValue}
							</span>
							<span className='mt-0.5 block text-[10px] font-semibold text-dorkinians-yellow md:text-xs'>New record</span>
						</p>
					) : (
						<p className='text-white font-bold tabular-nums text-sm md:text-base mt-1'>{displayValue}</p>
					)}
				</div>
			</div>
			{hasChallenger ? (
				<p className='text-[#E8C547]/90 text-[10px] md:text-xs mt-2'>
					⚠ Under threat - {rec.currentChallenger} on{" "}
					{typeof rec.challengerValue === "number" ? Math.round(rec.challengerValue) : rec.challengerValue}
				</p>
			) : null}
		</div>
	);
}

export default function RecordsSection() {
	const { getCachedPageData, setCachedPageData } = useNavigationStore();
	const [records, setRecords] = useState<ClubRecordDTO[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const matchday = useMatchday();
	const motionOn = useMotionOn();
	const [beaten, setBeaten] = useState<Record<string, SeenRecord>>({});
	const selectPlayer = useNavigationStore((s) => s.selectPlayer);
	const setMainPage = useNavigationStore((s) => s.setMainPage);
	const setStatsSubPage = useNavigationStore((s) => s.setStatsSubPage);

	const goToPlayerStats = (playerName: string) => {
		selectPlayer(playerName, "picker");
		setStatsSubPage("player-stats");
		setMainPage("stats");
	};

	useEffect(() => {
		let cancelled = false;
		(async () => {
			setLoading(true);
			setError(null);
			try {
				const cacheKey = generatePageCacheKey("club-info", "club-awards", "club-records", {});
				const data = await cachedFetch("/api/club-records", {
					method: "GET",
					cacheKey,
					getCachedPageData,
					setCachedPageData,
				});
				if (cancelled) return;
				setRecords(Array.isArray(data.records) ? data.records : []);
			} catch (e) {
				if (!cancelled) {
					setError("Could not load records");
					setRecords([]);
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [getCachedPageData, setCachedPageData]);

	// Records that have fallen since this device last looked. The old one is torn off once.
	useEffect(() => {
		if (!motionOn || records.length === 0) return;
		const now = Object.fromEntries(records.map((r) => [r.id, { holder: r.holderName ?? r.holderTeam ?? "", value: formatRecordValueDisplay(r) }]));
		const fallen = changedRecords(readSeen<Record<string, SeenRecord>>("club-records"), now);
		writeSeen("club-records", now);
		// eslint-disable-next-line react-hooks/set-state-in-effect -- decided from what this device saw last time
		if (Object.keys(fallen).length > 0) setBeaten(fallen);
	}, [records, motionOn]);

	const individual = records.filter((r) => r.category === "individual");
	const team = records.filter((r) => r.category === "team");

	if (loading) {
		return (
			<div data-testid='records-section' className='flex-shrink-0 pb-6 w-full mt-0 lg:mt-0'>
				<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Records</h3>
				<Sketch as={<RecordsSketch />} old={<Skeleton count={4} className='rounded-lg mb-2' height={56} />} />
			</div>
		);
	}

	if (error) {
		return (
			<div data-testid='records-section' className='flex-shrink-0 pb-6 w-full mt-0 lg:mt-0'>
				<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Records</h3>
				<p className='text-white/60 text-xs md:text-sm'>{error}</p>
			</div>
		);
	}

	if (records.length === 0) {
		return (
			<div data-testid='records-section' className='flex-shrink-0 pb-6 w-full mt-0 lg:mt-0'>
				<h3 className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>Records</h3>
				<p className='text-white/60 text-xs md:text-sm'>
					No club records are stored yet. Run a full seed in database-dorkinians so ClubRecord nodes are built.
				</p>
			</div>
		);
	}

	return (
		<div data-testid='records-section' className='flex-shrink-0 pb-6 w-full mt-0 pt-0'>
			<h3 id='club-records-heading' className='section-title text-lg md:text-xl font-bold text-dorkinians-yellow mb-4'>
				Records
			</h3>

			{individual.length > 0 ? (
				<div className='mb-6'>
					<h4 className='sub-title text-base md:text-lg font-bold text-white mb-4'>Individual Records</h4>
					<div className={matchday ? "mo-stones" : "rounded-lg border border-white/10 bg-white/[0.03] overflow-hidden divide-y divide-white/10"}>
						{individual.map((rec, i) => (
							<RecordRow key={rec.id} place={i} rec={rec} onPlayerClick={goToPlayerStats} beaten={beaten[rec.id]} />
						))}
					</div>
				</div>
			) : null}

			{team.length > 0 ? (
				<div>
					<h4 className='sub-title text-base md:text-lg font-bold text-white mb-4'>Team Records</h4>
					<div className={matchday ? "mo-stones" : "rounded-lg border border-white/10 bg-white/[0.03] overflow-hidden divide-y divide-white/10"}>
						{team.map((rec, i) => (
							<RecordRow key={rec.id} place={i} rec={rec} onPlayerClick={goToPlayerStats} beaten={beaten[rec.id]} />
						))}
					</div>
				</div>
			) : null}
		</div>
	);
}
