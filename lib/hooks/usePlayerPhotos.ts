"use client";

import { useEffect, useState } from "react";
import {
	PLAYER_PHOTO_MANIFEST_URL,
	toPlayerSlug,
	type PlayerPhotoEntry,
	type PlayerPhotoManifest,
} from "@/lib/utils/playerPhoto";

type ManifestPlayers = PlayerPhotoManifest["players"];

// One request per page session, shared by every PlayerPhoto on screen.
let manifestPromise: Promise<ManifestPlayers> | null = null;
let manifestCache: ManifestPlayers | null = null;

function loadManifest(): Promise<ManifestPlayers> {
	if (!manifestPromise) {
		manifestPromise = fetch(PLAYER_PHOTO_MANIFEST_URL, { mode: "cors" })
			.then((res) => (res.ok ? (res.json() as Promise<PlayerPhotoManifest>) : { generated: null, players: {} }))
			.then((manifest) => {
				manifestCache = manifest?.players ?? {};
				return manifestCache;
			})
			.catch(() => {
				// Never break a page over a missing photo: behave as if nobody has one,
				// and allow a retry on the next mount.
				manifestPromise = null;
				return {};
			});
	}
	return manifestPromise;
}

export type PlayerPhotoState =
	| { status: "loading" }
	| { status: "none" }
	| { status: "ready"; slug: string; entry: PlayerPhotoEntry };

function resolve(players: ManifestPlayers, playerName: string | null | undefined): PlayerPhotoState {
	if (!playerName) return { status: "none" };
	const slug = toPlayerSlug(playerName);
	const entry = slug ? players[slug] : undefined;
	return entry ? { status: "ready", slug, entry } : { status: "none" };
}

/** Whether a player has a hosted photo, and which version to load. */
export function usePlayerPhoto(playerName: string | null | undefined): PlayerPhotoState {
	const [players, setPlayers] = useState<ManifestPlayers | null>(manifestCache);

	useEffect(() => {
		if (players) return;
		let cancelled = false;
		loadManifest().then((loaded) => {
			if (!cancelled) setPlayers(loaded);
		});
		return () => {
			cancelled = true;
		};
	}, [players]);

	if (!players) return { status: "loading" };
	return resolve(players, playerName);
}
