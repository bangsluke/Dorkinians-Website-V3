import WrappedExperience from "@/components/wrapped/WrappedExperience";
import { notFound } from "next/navigation";
import { featureFlags } from "@/config-and-release/config";
import { getPublicSiteRoot } from "@/lib/utils/publicSiteUrl";
import { parseWrappedIncludeFriendlies, parseWrappedYear, wrappedFriendliesQuery } from "@/lib/wrapped/periodFilter";
import { wrappedSlugToPlayerName } from "@/lib/wrapped/slug";
import type { Metadata } from "next";
import { Suspense } from "react";

type WrappedPageProps = {
	params: Promise<{ playerSlug: string }>;
	searchParams: Promise<{ season?: string; year?: string; friendlies?: string }>;
};

export async function generateMetadata({ params, searchParams }: WrappedPageProps): Promise<Metadata> {
	if (!featureFlags.seasonWrapped) {
		return { title: "Not found" };
	}
	const { playerSlug } = await params;
	const sp = await searchParams;
	const season = typeof sp.season === "string" ? sp.season : undefined;
	const year = typeof sp.year === "string" ? parseWrappedYear(sp.year) : null;
	const isCalendar = year != null;
	let decoded = playerSlug;
	try {
		decoded = decodeURIComponent(playerSlug);
	} catch {
		decoded = playerSlug;
	}
	const name = wrappedSlugToPlayerName(decoded);
	const base = getPublicSiteRoot();
	const periodQ =
		isCalendar ? `year=${year}`
		: season ? `season=${encodeURIComponent(season)}`
		: "";
	const friendliesQ = wrappedFriendliesQuery(
		parseWrappedIncludeFriendlies(typeof sp.friendlies === "string" ? sp.friendlies : null),
	);
	const queryParts = [periodQ, friendliesQ].filter((part) => part.length > 0);
	const seasonQ = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
	const pathSlug = encodeURIComponent(playerSlug);
	const pageUrl = `${base}/wrapped/${pathSlug}${seasonQ}`;
	const ogImageUrl = `${base}/api/wrapped/${pathSlug}/og/1${seasonQ}`;
	const title =
		isCalendar ?
			name ? `${name} - Dorkinians ${year} Wrapped` : `Dorkinians ${year} Wrapped`
		: name ? `${name} - Dorkinians Wrapped`
		: "Dorkinians Wrapped";
	const kindLabel = isCalendar ? `${year} Calendar Wrapped` : "Season Wrapped";
	const storyNoun = isCalendar ? `${year}` : "season";

	return {
		title,
		description: name ? `${kindLabel} for ${name} (Dorkinians FC Stats).` : `Dorkinians ${kindLabel}.`,
		openGraph: {
			title,
			description: name ? `View ${name}'s ${storyNoun} story on Dorkinians FC Stats.` : `${kindLabel}.`,
			url: pageUrl,
			images: [{ url: ogImageUrl, width: 1200, height: 630, alt: "Dorkinians Wrapped" }],
			type: "website",
		},
		twitter: {
			card: "summary_large_image",
			title,
			images: [ogImageUrl],
		},
	};
}

function WrappedFallback() {
	return (
		<div className='relative min-h-screen min-h-[100dvh] w-full max-w-[100dvw] overflow-x-hidden overscroll-x-none flex flex-col items-center justify-center gap-3 bg-[#1a2218] bg-gradient-to-b from-[#1c2418] to-[#2a3220] text-white'>
			<p className='text-white/70'>Loading…</p>
		</div>
	);
}

export default async function WrappedPage({ params }: { params: Promise<{ playerSlug: string }> }) {
	if (!featureFlags.seasonWrapped) {
		notFound();
	}
	const { playerSlug } = await params;
	return (
		<Suspense fallback={<WrappedFallback />}>
			<WrappedExperience playerSlug={playerSlug} />
		</Suspense>
	);
}
