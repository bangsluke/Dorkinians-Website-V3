import dynamic from "next/dynamic";
import { PageShellSkeleton } from "@/components/skeletons";
import type { StatsSubPage } from "@/lib/stores/navigation";
import { wrapDynamicImport } from "@/lib/utils/chunkLoadRetry";
import { shouldSkipPrefetch } from "@/lib/utils/prefetchPage";

const loaders = {
	"player-stats": () => import("./PlayerStats"),
	"team-stats": () => import("./TeamStats"),
	"club-stats": () => import("./ClubStats"),
	comparison: () => import("./Comparison"),
};

const loading = () => <PageShellSkeleton page="stats" />;

/** Each sub-page is its own download, so opening Player Stats does not fetch the other three. */
export const statsSubPages: { id: StatsSubPage; component: React.ComponentType; label: string }[] = [
	{ id: "player-stats", component: dynamic(() => wrapDynamicImport(loaders["player-stats"]), { ssr: false, loading }), label: "Player Stats" },
	{ id: "team-stats", component: dynamic(() => wrapDynamicImport(loaders["team-stats"]), { ssr: false, loading }), label: "Team Stats" },
	{ id: "club-stats", component: dynamic(() => wrapDynamicImport(loaders["club-stats"]), { ssr: false, loading }), label: "Club Stats" },
	{ id: "comparison", component: dynamic(() => wrapDynamicImport(loaders.comparison), { ssr: false, loading }), label: "Player Comparison" },
];

export function preloadStatsSubPages(): void {
	if (shouldSkipPrefetch()) return;
	for (const load of Object.values(loaders)) void load().catch(() => {});
}
