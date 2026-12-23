import { create } from "zustand";
import type { ShareKind } from "@/lib/share/cards";
import type { PlayerFilters } from "@/lib/stores/navigation";

/**
 * `name` is the player, team or club. With a second player the dialog shares their comparison and offers no other stats.
 * Without `filters` the dialog follows the filters of the matching Stats page and can change them.
 */
export type ShareSubject = { kind?: ShareKind; name: string; secondPlayer?: string; filters?: PlayerFilters };

export const useShareDialog = create<{ subject: ShareSubject | null }>(() => ({ subject: null }));
export const closeShareDialog = () => useShareDialog.setState({ subject: null });
