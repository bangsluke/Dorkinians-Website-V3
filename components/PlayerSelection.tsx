"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Listbox } from "@headlessui/react";
import { ChevronUpDownIcon, CheckIcon } from "@heroicons/react/20/solid";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { FacePicker } from "@/components/motion/scenes/choose";
import { useMatchday } from "@/lib/motion/preference";
import { useNavigationStore } from "@/lib/stores/navigation";
import PenOnPaperIcon from "@/components/icons/PenOnPaperIcon";
import { HoverTooltip } from "@/components/ui/Tooltip";
import { log } from "@/lib/utils/logger";

interface Player {
	playerName: string;
	mostPlayedForTeam: string;
}

interface PlayerSelectionProps {
	onPlayerSelect: (playerName: string, source?: "picker" | "recent") => void;
	onEditClick: () => void;
	onClearPlayer: () => void;
	selectedPlayer: string | null;
	isEditMode: boolean;
	/** Players this device has looked at before, latest first. */
	recentPlayers?: string[];
}

export default function PlayerSelection({ onPlayerSelect, onEditClick, onClearPlayer, selectedPlayer, isEditMode, recentPlayers = [] }: PlayerSelectionProps) {
	const matchday = useMatchday();
	const [localSelectedPlayer, setLocalSelectedPlayer] = useState(selectedPlayer || "");
	const [isSubmitted, setIsSubmitted] = useState(!!selectedPlayer && !isEditMode);
	const [query, setQuery] = useState("");
	const [allPlayers, setAllPlayers] = useState<Player[]>([]);
	const [isLoadingPlayers, setIsLoadingPlayers] = useState(false);
	const [playersLoaded, setPlayersLoaded] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);

	const isFilterDataLoaded = useNavigationStore((s) => s.isFilterDataLoaded);

	// Prefer players seeded by filter-bootstrap; fall back to /api/players after a short wait
	useEffect(() => {
		if (playersLoaded) return;

		let cancelled = false;
		let timeoutId: ReturnType<typeof setTimeout> | undefined;

		const fetchAllPlayers = async () => {
			setIsLoadingPlayers(true);
			try {
				const { fetchPlayersList } = await import("@/lib/utils/playersListCache");
				const players = await fetchPlayersList();
				if (cancelled) return;
				setAllPlayers((players || []) as Player[]);
				setPlayersLoaded(true);
			} catch (error) {
				if (!cancelled) {
					log("error", "Error fetching players:", error);
					setAllPlayers([]);
				}
			} finally {
				if (!cancelled) {
					setIsLoadingPlayers(false);
				}
			}
		};

		if (isFilterDataLoaded) {
			void fetchAllPlayers();
		} else {
			// Give bootstrap a head start so seedPlayersList can populate the shared cache
			timeoutId = setTimeout(() => {
				void fetchAllPlayers();
			}, 400);
		}

		return () => {
			cancelled = true;
			if (timeoutId !== undefined) {
				clearTimeout(timeoutId);
			}
		};
	}, [playersLoaded, isFilterDataLoaded]);

	// Client-side filtering function
	const getFilteredPlayers = () => {
		if (query.length < 3) {
			return [];
		}
		return allPlayers.filter((player) => player.playerName && player.playerName.toLowerCase().includes(query.toLowerCase()));
	};

	// Reset local state when entering edit mode
	useEffect(() => {
		if (isEditMode) {
			setLocalSelectedPlayer("");
			setIsSubmitted(false);
			setQuery("");
		}
	}, [isEditMode]);

	// Set local state when player is selected
	useEffect(() => {
		if (selectedPlayer && !isEditMode) {
			log("info", "✅ [Player Selection] Setting local state for selected player:", selectedPlayer);
			setLocalSelectedPlayer(selectedPlayer);
			setIsSubmitted(true);
		}
	}, [selectedPlayer, isEditMode]);

	const handlePlayerSelect = (player: Player) => {
		const playerName = player.playerName;
		setLocalSelectedPlayer(playerName);
		setIsSubmitted(true);
		onPlayerSelect(playerName);

		// Trigger async data fetching and caching
		// This will be handled by the navigation store's selectPlayer method
	};

	const handleKeyDown = (e: React.KeyboardEvent) => {
		// Prevent Listbox from handling space key and other text input keys
		if (e.key === " " || e.key.length === 1) {
			e.stopPropagation();
			return;
		}

		// Only handle Enter key for player selection
		if (e.key === "Enter" && localSelectedPlayer.trim()) {
			// Find the player object that matches the selected name
			const selectedPlayerObj = allPlayers.find((p) => p.playerName && p.playerName === localSelectedPlayer.trim());
			if (selectedPlayerObj) {
				handlePlayerSelect(selectedPlayerObj);
			}
		}
	};

	const handleDropdownOpen = () => {
		// Focus the input field when dropdown opens
		setTimeout(() => {
			if (inputRef.current) {
				inputRef.current.focus();
			}
		}, 100);
	};

	if (matchday && (isEditMode || !selectedPlayer || !isSubmitted)) {
		return <FacePicker recent={recentPlayers} players={allPlayers} loading={!playersLoaded} onPick={onPlayerSelect} />;
	}

	// If we're in edit mode, show the selection form
	if (isEditMode) {
		return (
			<motion.div
				key='player-selection-edit'
				initial={{ opacity: 0, y: 20 }}
				animate={{ opacity: 1, y: 0 }}
				exit={{ opacity: 0, y: -20 }}
				transition={{ duration: 0.5 }}
				className='w-full max-w-md mx-auto'>
				<div className='space-y-4'>
					<div>
				<Listbox
					value={localSelectedPlayer}
					onChange={(playerName) => {
						const player = allPlayers.find((p) => p.playerName && p.playerName === playerName);
						if (player) handlePlayerSelect(player);
					}}>
					<div className='relative'>
						<Listbox.Button
							data-testid="player-selection-button"
							onClick={handleDropdownOpen}
							className='relative w-full cursor-default dark-dropdown py-3 pl-4 pr-10 text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-sm md:text-base'>
									<span className={`block truncate ${localSelectedPlayer ? "text-white" : "text-yellow-300"}`}>
										{localSelectedPlayer || "Choose a player..."}
									</span>
									<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
										<ChevronUpDownIcon className='h-5 w-5 text-yellow-300' aria-hidden='true' />
									</span>
								</Listbox.Button>
								<Listbox.Options
									className='absolute z-[9999] mt-1 max-h-60 w-full overflow-auto dark-dropdown py-1 text-sm md:text-base shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none'
									onKeyDown={(e) => {
										// Prevent Listbox from handling text input keys
										if (e.key === " " || e.key.length === 1) {
											e.stopPropagation();
										}
									}}>
									<div className='px-3 py-2'>
										<input
											ref={inputRef}
											data-testid="player-selection-input"
											type='text'
											placeholder={query.length < 3 ? "Type at least 3 characters..." : "Type to filter players..."}
											value={query}
											onChange={(e) => setQuery(e.target.value)}
											onKeyDown={handleKeyDown}
											onKeyUp={(e) => {
												// Prevent event bubbling for text input keys
												if (e.key === " " || e.key.length === 1) {
													e.stopPropagation();
												}
											}}
											onInput={(e) => {
												// Ensure all input including spaces is properly handled
												const target = e.target as HTMLInputElement;
												setQuery(target.value);
											}}
											enterKeyHint='search'
											className='dark-input w-full text-sm'
										/>
									</div>
									{!playersLoaded && isLoadingPlayers && <div className='px-3 py-2 text-yellow-300 text-sm'>Loading players...</div>}
									{playersLoaded && query.length < 3 && (
										<div className='px-3 py-2 text-yellow-300 text-sm'>Type at least 3 characters to filter players</div>
									)}
									{playersLoaded && query.length >= 3 && getFilteredPlayers().length === 0 && (
										<div className='px-3 py-2 text-yellow-300 text-sm'>No players found</div>
									)}
									{getFilteredPlayers().map((player, playerIdx) => (
										<Listbox.Option
											key={playerIdx}
											data-testid="player-selection-option"
											className={({ active }) =>
												`relative cursor-default select-none dark-dropdown-option ${active ? "bg-yellow-400/10 text-yellow-300" : "text-white"}`
											}
											value={player.playerName}>
											{({ selected }) => (
												<span className={`block truncate ${selected ? "font-medium" : "font-normal"}`}>
													{player.playerName} ({player.mostPlayedForTeam || "Unknown"})
												</span>
											)}
										</Listbox.Option>
									))}
								</Listbox.Options>
							</div>
						</Listbox>
					</div>
				</div>
			</motion.div>
		);
	}

	// If we have a selected player, show the player name with edit button
	if (selectedPlayer && isSubmitted) {
		return (
			<motion.div
				key='player-name-display'
				initial={{ opacity: 0, y: 20 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.5 }}
				className='text-center'>
				<div className='flex items-center justify-center space-x-2 md:space-x-3'>
					<h2 className='text-xl md:text-2xl font-semibold text-white'>{selectedPlayer}</h2>
					<HoverTooltip content='Edit player selection'>
						<button
							data-testid="player-selection-edit-button"
							onClick={onEditClick}
							className='p-1.5 md:p-2 text-yellow-300 hover:text-yellow-200 hover:bg-yellow-400/10 rounded-full transition-colors'
							aria-label='Edit player selection'>
							<PenOnPaperIcon className='h-4 w-4 md:h-5 md:w-5' />
						</button>
					</HoverTooltip>
				</div>
			</motion.div>
		);
	}

	// Initial player selection form
	return (
		<motion.div
			key='player-selection-initial'
			initial={{ opacity: 0, y: 20 }}
			animate={{ opacity: 1, y: 0 }}
			exit={{ opacity: 0, y: -20 }}
			transition={{ duration: 0.5 }}
			className='w-full max-w-md mx-auto'>
			<div className='space-y-4'>
				<div>
					<Listbox
						value={localSelectedPlayer}
						onChange={(playerName) => {
							const player = allPlayers.find((p) => p.playerName && p.playerName === playerName);
							if (player) handlePlayerSelect(player);
						}}>
						<div className='relative'>
							<HoverTooltip content="Type to search and select a player" className="w-full">
								<Listbox.Button
									data-testid="player-selection-button"
									onClick={handleDropdownOpen}
									className='relative block w-full cursor-default dark-dropdown py-3 pl-10 pr-10 text-left shadow-md hover:bg-yellow-400/10 hover:border-yellow-400/30 border border-transparent transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-opacity-75 focus-visible:ring-offset-2 focus-visible:ring-offset-yellow-300 text-sm md:text-base'
									aria-label="Type to search and select a player">
								<span className='pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3'>
									<MagnifyingGlassIcon className='h-5 w-5 text-yellow-300' aria-hidden='true' />
								</span>
								<span className={`block truncate ${localSelectedPlayer ? "text-white" : "text-yellow-300"}`}>
									{localSelectedPlayer || "Search for a player..."}
								</span>
								<span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
									<ChevronUpDownIcon className='h-5 w-5 text-yellow-300' aria-hidden='true' />
								</span>
							</Listbox.Button>
							</HoverTooltip>
							<Listbox.Options
								className='absolute z-[9999] mt-1 max-h-60 w-full overflow-auto dark-dropdown py-1 text-sm md:text-base shadow-lg ring-1 ring-yellow-400 ring-opacity-20 focus:outline-none'
								onKeyDown={(e) => {
									// Prevent Listbox from handling text input keys
									if (e.key === " " || e.key.length === 1) {
										e.stopPropagation();
									}
								}}>
								<div className='px-3 py-2'>
									<input
										ref={inputRef}
										data-testid="player-selection-input"
										type='text'
										placeholder={query.length < 3 ? "Type at least 3 characters..." : "Type to filter players..."}
										value={query}
										onChange={(e) => setQuery(e.target.value)}
										onKeyDown={handleKeyDown}
										onKeyUp={(e) => {
											// Prevent event bubbling for text input keys
											if (e.key === " " || e.key.length === 1) {
												e.stopPropagation();
											}
										}}
										onInput={(e) => {
											// Ensure all input including spaces is properly handled
											const target = e.target as HTMLInputElement;
											setQuery(target.value);
										}}
										enterKeyHint='search'
										className='dark-input w-full text-sm'
									/>
								</div>
								{!playersLoaded && isLoadingPlayers && <div className='px-3 py-2 text-yellow-300 text-sm'>Loading players...</div>}
								{playersLoaded && query.length < 3 && (
									<div className='px-3 py-2 text-yellow-300 text-sm'>Type at least 3 characters to filter players</div>
								)}
								{playersLoaded && query.length >= 3 && getFilteredPlayers().length === 0 && (
									<div className='px-3 py-2 text-yellow-300 text-sm'>No players found</div>
								)}
								{getFilteredPlayers().map((player, playerIdx) => (
									<Listbox.Option
										key={playerIdx}
										data-testid="player-selection-option"
										className={({ active }) =>
											`relative cursor-default select-none dark-dropdown-option ${active ? "bg-yellow-400/10 text-yellow-300" : "text-white"}`
										}
										value={player.playerName}>
										{({ selected }) => (
											<span className={`block truncate ${selected ? "font-medium" : "font-normal"}`}>
												{player.playerName} ({player.mostPlayedForTeam})
											</span>
										)}
									</Listbox.Option>
								))}
							</Listbox.Options>
						</div>
					</Listbox>
				</div>
			</div>
		</motion.div>
	);
}
