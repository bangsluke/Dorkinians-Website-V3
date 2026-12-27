"use client";

import { useEffect, useState } from "react";
import {
	getPlayerPhotoUrls,
	PLAYER_PHOTO_MANIFEST_URL,
	photoSlugCandidates,
	type PlayerPhotoEntry,
	type PlayerPhotoManifest,
} from "@/lib/utils/playerPhoto";
import { fetchPlayersList } from "@/lib/utils/playersListCache";

type ManifestPlayers = PlayerPhotoManifest["players"];
/** Player name -> Player.playerImage filename from the Players sheet. */
type PlayerImages = Record<string, string>;
type PhotoSources = { manifest: ManifestPlayers; images: PlayerImages };

// One request each per page session, shared by every PlayerPhoto on screen.
let manifestPromise: Promise<ManifestPlayers> | null = null;
let imagesPromise: Promise<PlayerImages> | null = null;
let sourcesCache: PhotoSources | null = null;

function loadManifest(): Promise<ManifestPlayers> {
	if (!manifestPromise) {
		manifestPromise = fetch(PLAYER_PHOTO_MANIFEST_URL, { mode: "cors" })
			.then((res) => (res.ok ? (res.json() as Promise<PlayerPhotoManifest>) : { generated: null, players: {} }))
			.then((manifest) => manifest?.players ?? {})
			.catch(() => {
				// Never break a page over a missing photo: behave as if nobody has one,
				// and allow a retry on the next mount.
				manifestPromise = null;
				return {};
			});
	}
	return manifestPromise;
}

/** Filenames stored on Player nodes. Without them, photos fall back to name-derived slugs. */
function loadPlayerImages(): Promise<PlayerImages> {
	if (!imagesPromise) {
		imagesPromise = fetchPlayersList()
			.then((players) => {
				const images: PlayerImages = {};
				for (const p of players) {
					if (p.playerName && p.playerImage) images[p.playerName] = p.playerImage;
				}
				return images;
			})
			.catch(() => {
				imagesPromise = null;
				return {};
			});
	}
	return imagesPromise;
}

function loadSources(): Promise<PhotoSources> {
	return Promise.all([loadManifest(), loadPlayerImages()]).then(([manifest, images]) => {
		const sources = { manifest, images };
		// A failed load clears its promise; keep the result for this mount but let the next mount retry.
		if (manifestPromise && imagesPromise) sourcesCache = sources;
		return sources;
	});
}

export type PlayerPhotoState =
	| { status: "loading" }
	| { status: "none" }
	| { status: "ready"; slug: string; entry: PlayerPhotoEntry };

export function resolvePlayerPhoto(sources: PhotoSources, playerName: string | null | undefined): PlayerPhotoState {
	if (!playerName) return { status: "none" };
	for (const slug of photoSlugCandidates(playerName, sources.images[playerName])) {
		const entry = sources.manifest[slug];
		if (entry) return { status: "ready", slug, entry };
	}
	return { status: "none" };
}

/** Thumbnail address for a player if the photo list has already loaded, for animations that cannot wait. */
export function peekPlayerPhotoThumb(playerName: string, size: number): string | null {
	const photo = sourcesCache ? resolvePlayerPhoto(sourcesCache, playerName) : null;
	return photo?.status === "ready" ? getPlayerPhotoUrls(photo.slug, photo.entry, size).thumb : null;
}

/** Whether a player has a hosted photo, and which file and version to load. */
export function usePlayerPhoto(playerName: string | null | undefined): PlayerPhotoState {
	const [sources, setSources] = useState<PhotoSources | null>(sourcesCache);

	useEffect(() => {
		if (sources) return;
		let cancelled = false;
		loadSources().then((loaded) => {
			if (!cancelled) setSources(loaded);
		});
		return () => {
			cancelled = true;
		};
	}, [sources]);

	if (!sources) return { status: "loading" };
	return resolvePlayerPhoto(sources, playerName);
}
