import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { headers } from "next/headers";
import PlayerProfileView from "@/components/profile/PlayerProfileView";
import { featureFlags } from "@/config-and-release/config";
import type { PlayerData } from "@/lib/stores/navigation";
import { profileSlugToPlayerName } from "@/lib/profile/slug";
import { playerNameToWrappedSlug } from "@/lib/wrapped/slug";

type InitialWrappedMeta = {
	seasons: string[];
	selectedSeason: string | null;
	defaultSeason: string | null;
	/** Calendar years (`YYYY`) with appearances, newest first; drives the December Calendar Wrapped promo. */
	years?: string[];
};

export async function generateMetadata(): Promise<Metadata> {
	if (!featureFlags.playerProfile) {
		return { title: "Not found" };
	}
	return {};
}

export default async function PlayerProfilePage({ params }: { params: Promise<{ playerSlug: string }> }) {
	if (!featureFlags.playerProfile) {
		notFound();
	}
	const { playerSlug } = await params;
	// Same decoding as PlayerProfileView, so names with a real hyphen (encoded as %2D) prefetch the right headline.
	const playerName = profileSlugToPlayerName(playerSlug);
	let initialHeadlineData: PlayerData | null = null;
	let initialWrappedMeta: InitialWrappedMeta | null = null;
	if (featureFlags.profileServerHeadline && playerName) {
		try {
			const headerStore = await headers();
			const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
			const proto = headerStore.get("x-forwarded-proto") ?? "https";
			if (host) {
				const wrappedSlug = featureFlags.seasonWrapped ? playerNameToWrappedSlug(playerName) : null;
				const [headlineRes, wrappedMetaRes] = await Promise.all([
					fetch(`${proto}://${host}/api/player-data?playerName=${encodeURIComponent(playerName)}&profileHeadline=1`, {
						next: { revalidate: 120 },
					}),
					wrappedSlug
						? fetch(`${proto}://${host}/api/wrapped/${encodeURIComponent(wrappedSlug)}?meta=1`, {
								next: { revalidate: 300 },
							})
						: Promise.resolve(null),
				]);
				if (headlineRes.ok) {
					const json = (await headlineRes.json()) as { playerData?: PlayerData };
					initialHeadlineData = json.playerData ?? null;
				}
				if (wrappedMetaRes?.ok) {
					const wrappedMetaJson = (await wrappedMetaRes.json()) as {
						seasonsAvailable?: string[];
						yearsAvailable?: string[];
						season?: string;
					};
					const seasons = Array.isArray(wrappedMetaJson.seasonsAvailable) ? wrappedMetaJson.seasonsAvailable : [];
					const selectedSeason = typeof wrappedMetaJson.season === "string" ? wrappedMetaJson.season : null;
					const defaultSeason = selectedSeason ?? seasons[0] ?? null;
					const years = Array.isArray(wrappedMetaJson.yearsAvailable) ? wrappedMetaJson.yearsAvailable : [];
					initialWrappedMeta = { seasons, selectedSeason: defaultSeason, defaultSeason, years };
				}
			}
		} catch {
			initialHeadlineData = null;
			initialWrappedMeta = null;
		}
	}
	return (
		<PlayerProfileView
			playerSlug={playerSlug}
			initialHeadlineData={initialHeadlineData}
			initialWrappedMeta={initialWrappedMeta}
		/>
	);
}
